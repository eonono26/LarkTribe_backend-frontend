import base64
import mimetypes
from datetime import timedelta

import requests
from django.conf import settings
from django.utils import timezone
from rest_framework import permissions, status, views
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, NotFound

from catalog.models import Product
from .models import TryOnLook

FASHN_BASE = "https://api.fashn.ai/v1"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
DAILY_LIMIT = 5
AVATAR_REUSE_DAYS = 2


def _session_key(request):
    if not request.session.session_key:
        request.session.save()
    return request.session.session_key or ""


def _owner_filter(request):
    if request.user.is_authenticated:
        return {"user_id": request.user.id}
    return {"session_key": _session_key(request), "user_id__isnull": True}


def _owned_look(request, pk):
    try:
        return TryOnLook.objects.get(pk=pk, **_owner_filter(request))
    except TryOnLook.DoesNotExist:
        raise NotFound("Try-on result was not found.")


def _upload_data_uri(upload):
    if upload.size > MAX_UPLOAD_BYTES:
        raise ValidationError("Each photo must be 10 MB or smaller.")
    content_type = getattr(upload, "content_type", "") or mimetypes.guess_type(upload.name)[0] or "image/jpeg"
    if not content_type.startswith("image/"):
        raise ValidationError("Upload JPG, PNG or WebP photos.")
    raw = upload.read()
    if not raw:
        raise ValidationError("An uploaded photo is empty.")
    return f"data:{content_type};base64,{base64.b64encode(raw).decode('ascii')}"


def _field_data_uri(field):
    if not field:
        raise ValidationError("This product does not have a usable image yet.")
    try:
        field.open("rb")
        raw = field.read()
        field.close()
    except Exception as exc:
        raise ValidationError("The product image could not be loaded.") from exc
    if not raw:
        raise ValidationError("The product image is empty.")
    mime = mimetypes.guess_type(getattr(field, "name", ""))[0] or "image/jpeg"
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def _profile_photo_data_uri(user):
    field = getattr(user, "profile_picture", None)
    if not field:
        raise ValidationError("Add a profile photo first, or upload a selfie.")
    return _field_data_uri(field)


def _fashn_headers():
    if not settings.FASHN_API_KEY:
        raise ValidationError("Virtual try-on is not configured yet.")
    return {"Authorization": f"Bearer {settings.FASHN_API_KEY}", "Content-Type": "application/json"}


def _start_fashn(payload):
    try:
        response = requests.post(f"{FASHN_BASE}/run", json=payload, headers=_fashn_headers(), timeout=30)
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise ValidationError("The virtual try-on service is temporarily unavailable.") from exc
    if not response.ok or not data.get("id"):
        raise ValidationError("The virtual try-on could not be started. Please try again.")
    return data["id"]


def _garment_data_uri(product_id):
    try:
        product = Product.objects.prefetch_related("images").get(pk=product_id, status=Product.Status.ACTIVE)
    except Product.DoesNotExist:
        raise ValidationError("This product is no longer available.")
    front = product.images.filter(view="front").first() or product.images.first()
    if not front:
        raise ValidationError("This product needs a front photo before virtual try-on is available.")
    return _field_data_uri(front.image)


def _serialize(look):
    return {
        "id": look.id,
        "status": look.status,
        "error": look.error,
        "product": look.product_id,
        "product_name": look.product_name,
        "product_slug": look.product_slug,
        "color": look.color,
        "outfit": look.outfit,
        "result_url": look.result_url or None,
        "is_saved": look.is_saved,
        "is_shared": look.is_shared,
        "share_path": f"/tryon/shared/{look.share_token}" if look.is_shared else None,
        "created_at": look.created_at.isoformat(),
    }


def _refresh_provider_status(look):
    if look.status not in (TryOnLook.Status.PENDING, TryOnLook.Status.PROCESSING):
        return look
    try:
        response = requests.get(
            f"{FASHN_BASE}/status/{look.provider_prediction_id}",
            headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}"},
            timeout=15,
        )
        data = response.json()
        if not response.ok:
            return look
        provider_status = data.get("status", "")
        if provider_status in ("queued", "in_queue", "starting", "in_progress", "processing"):
            look.status = TryOnLook.Status.PROCESSING
        elif provider_status == "completed":
            output = data.get("output") or []
            if isinstance(output, dict):
                output = output.get("images") or []
            if not output:
                look.status = TryOnLook.Status.FAILED
                look.error = "The try-on provider returned no result image."
            elif look.stage == "avatar":
                # Build a reusable identity-preserving model, then dress it in the selected item.
                avatar_url = output[0]
                try:
                    garment = _garment_data_uri(look.product_id)
                    prediction_id = _start_fashn({
                        "model_name": settings.FASHN_MODEL or "tryon-v1.6",
                        "inputs": {
                            "model_image": avatar_url,
                            "garment_image": garment,
                            "category": "auto",
                            "moderation_level": "conservative",
                            "mode": "balanced",
                            "num_samples": 1,
                            "output_format": "jpeg",
                        },
                    })
                    look.avatar_url = avatar_url
                    look.avatar_created_at = timezone.now()
                    look.provider_prediction_id = prediction_id
                    look.stage = "tryon"
                    look.status = TryOnLook.Status.PENDING
                except ValidationError as exc:
                    look.status = TryOnLook.Status.FAILED
                    look.error = str(exc)
            else:
                look.result_url = output[0]
                look.status = TryOnLook.Status.DONE
        elif provider_status == "failed":
            look.status = TryOnLook.Status.FAILED
            provider_error = data.get("error")
            if isinstance(provider_error, dict):
                provider_error = provider_error.get("message") or provider_error.get("name")
            look.error = str(provider_error or "The virtual try-on could not be completed.")
        look.save(update_fields=["status", "result_url", "error", "avatar_url", "avatar_created_at", "provider_prediction_id", "stage"])
    except (requests.RequestException, ValueError):
        pass
    return look


class TryOnConfigView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        enabled = bool(settings.FASHN_API_KEY)
        return Response({
            "enabled": enabled,
            "provider": "FASHN" if enabled else "not_configured",
            "photorealistic": enabled,
            "daily_limit": DAILY_LIMIT,
            "max_upload_mb": 10,
            "retention_days": 3,
            "privacy_notice": "Upload one selfie and one full-body photo. With your consent, both are sent securely to FASHN to create a reusable avatar. LarkTribe does not retain the original photos; generated provider images are available for a limited time.",
        })


class TryOnAvatarStatusView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        look = TryOnLook.objects.filter(
            user_id=request.user.id,
            avatar_url__gt="",
            avatar_created_at__gte=timezone.now() - timedelta(days=AVATAR_REUSE_DAYS),
        ).order_by("-avatar_created_at").first()
        return Response({
            "has_avatar": bool(look),
            "created_at": look.avatar_created_at.isoformat() if look and look.avatar_created_at else None,
            "reuse_window_days": AVATAR_REUSE_DAYS,
        })


class TryOnCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if not settings.FASHN_API_KEY:
            raise ValidationError("Virtual try-on is not configured yet.")
        if str(request.data.get("consent", "")).lower() not in ("true", "1", "yes"):
            raise ValidationError("Consent is required before processing your photos.")
        try:
            product = Product.objects.prefetch_related("images").get(
                pk=request.data.get("product"), status=Product.Status.ACTIVE
            )
        except (Product.DoesNotExist, TypeError, ValueError):
            raise ValidationError("Choose an available product to try on.")

        session = _session_key(request)
        owner = {"user_id": request.user.id}
        today = timezone.localdate()
        if TryOnLook.objects.filter(**owner, created_at__date=today).count() >= DAILY_LIMIT:
            raise ValidationError(f"You have reached today's {DAILY_LIMIT} try-on limit.")

        existing_avatar = TryOnLook.objects.filter(
            **owner,
            avatar_url__gt="",
            avatar_created_at__gte=timezone.now() - timedelta(days=AVATAR_REUSE_DAYS),
        ).order_by("-avatar_created_at").first()

        if existing_avatar:
            prediction_id = _start_fashn({
                "model_name": settings.FASHN_MODEL or "tryon-v1.6",
                "inputs": {
                    "model_image": existing_avatar.avatar_url,
                    "garment_image": _garment_data_uri(product.id),
                    "category": "auto",
                    "moderation_level": "conservative",
                    "mode": "balanced",
                    "num_samples": 1,
                    "output_format": "jpeg",
                },
            })
            stage = "tryon"
            avatar_url = existing_avatar.avatar_url
        else:
            full_body = request.FILES.get("photo")
            selfie = request.FILES.get("selfie")
            if not full_body:
                raise ValidationError("Upload a full-body photo to create your avatar.")
            if not selfie and str(request.data.get("use_profile_photo", "")).lower() not in ("true", "1", "yes"):
                raise ValidationError("Upload a selfie to create your personal avatar.")
            full_body_data = _upload_data_uri(full_body)
            selfie_data = _upload_data_uri(selfie) if selfie else _profile_photo_data_uri(request.user)

            # Face reference preserves identity; full-body reference anchors pose and proportions.
            prediction_id = _start_fashn({
                "model_name": "model-create",
                "inputs": {
                    "image_reference": full_body_data,
                    "face_reference": selfie_data,
                    "face_reference_mode": "match_reference",
                    "prompt": "Create a photorealistic full-body fashion avatar of the same person. Preserve their body proportions and natural appearance. Neutral fitted base clothing, front-facing standing pose, simple studio background.",
                    "aspect_ratio": "2:3",
                    "resolution": "1k",
                    "generation_mode": "fast",
                    "output_format": "jpeg",
                },
            })
            stage = "avatar"
            avatar_url = ""

        look = TryOnLook.objects.create(
            user_id=request.user.id,
            session_key=session,
            product_id=product.id,
            product_name=product.name,
            product_slug=product.slug,
            provider_prediction_id=prediction_id,
            stage=stage,
            avatar_url=avatar_url,
            avatar_created_at=(existing_avatar.avatar_created_at if existing_avatar else None),
            color=str(request.data.get("color", ""))[:40],
            status=TryOnLook.Status.PENDING,
            outfit=[{"id": product.id, "name": product.name, "slug": product.slug}],
        )
        return Response(_serialize(look), status=status.HTTP_201_CREATED)


class TryOnDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        look = _refresh_provider_status(_owned_look(request, pk))
        return Response(_serialize(look))

    def delete(self, request, pk):
        look = _owned_look(request, pk)
        look.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TryOnSaveView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        look = _owned_look(request, pk)
        look.is_saved = bool(request.data.get("saved"))
        look.save(update_fields=["is_saved"])
        return Response(_serialize(look))


class TryOnShareView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        look = _owned_look(request, pk)
        look.is_shared = bool(request.data.get("shared"))
        look.save(update_fields=["is_shared"])
        return Response(_serialize(look))


class TryOnLooksView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        looks = TryOnLook.objects.filter(user_id=request.user.id, is_saved=True)[:50]
        return Response([_serialize(look) for look in looks])


class SharedTryOnView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        try:
            look = TryOnLook.objects.get(share_token=token, is_shared=True, status=TryOnLook.Status.DONE)
        except TryOnLook.DoesNotExist:
            raise NotFound("This shared try-on is unavailable.")
        return Response(_serialize(look))
