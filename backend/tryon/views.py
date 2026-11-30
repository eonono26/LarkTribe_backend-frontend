import base64
import mimetypes
import requests

from django.conf import settings
from django.core.files.base import ContentFile
from django.utils import timezone
from rest_framework import permissions, status, views
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, NotFound

from catalog.models import Product
from .models import TryOnLook

FASHN_BASE = "https://api.fashn.ai/v1"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
DAILY_LIMIT = 5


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


def _data_uri(upload, max_bytes=MAX_UPLOAD_BYTES):
    if upload.size > max_bytes:
        raise ValidationError("Image must be 10 MB or smaller.")
    content_type = getattr(upload, "content_type", "") or mimetypes.guess_type(upload.name)[0] or "image/jpeg"
    if not content_type.startswith("image/"):
        raise ValidationError("Upload a JPG, PNG or WebP image.")
    raw = upload.read()
    if not raw:
        raise ValidationError("The uploaded image is empty.")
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


def _fashn_headers():
    if not settings.FASHN_API_KEY:
        raise ValidationError("Virtual try-on is not configured yet.")
    return {"Authorization": f"Bearer {settings.FASHN_API_KEY}", "Content-Type": "application/json"}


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
        if provider_status in ("queued", "starting", "in_progress", "processing"):
            look.status = TryOnLook.Status.PROCESSING
        elif provider_status == "completed":
            output = data.get("output") or []
            if output:
                look.result_url = output[0]
                look.status = TryOnLook.Status.DONE
            else:
                look.status = TryOnLook.Status.FAILED
                look.error = "The try-on provider returned no result image."
        elif provider_status == "failed":
            look.status = TryOnLook.Status.FAILED
            look.error = data.get("error") or "The virtual try-on could not be completed."
        look.save(update_fields=["status", "result_url", "error"])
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
            "privacy_notice": "Your photo is sent securely to the virtual try-on provider only after you consent. LarkTribe does not retain the uploaded source photo.",
        })


class TryOnCreateView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if not settings.FASHN_API_KEY:
            raise ValidationError("Virtual try-on is not configured yet.")
        if str(request.data.get("consent", "")).lower() not in ("true", "1", "yes"):
            raise ValidationError("Consent is required before processing your photo.")
        product_id = request.data.get("product")
        try:
            product = Product.objects.prefetch_related("images").get(pk=product_id, status=Product.Status.ACTIVE)
        except (Product.DoesNotExist, TypeError, ValueError):
            raise ValidationError("Choose an available product to try on.")

        session = _session_key(request)
        owner = {"user_id": request.user.id} if request.user.is_authenticated else {"user_id__isnull": True, "session_key": session}
        today = timezone.localdate()
        daily_count = TryOnLook.objects.filter(**owner, created_at__date=today).count()
        if daily_count >= DAILY_LIMIT:
            raise ValidationError(f"You have reached today's {DAILY_LIMIT} try-on limit.")

        if str(request.data.get("use_profile_photo", "")).lower() in ("true", "1", "yes"):
            if not request.user.is_authenticated:
                raise ValidationError("Sign in to use your saved profile photo.")
            photo_field = getattr(request.user, "profile_picture", None)
            if not photo_field:
                raise ValidationError("Add a profile photo first, or upload a photo for this try-on.")
            # Read the stored profile image into memory; never expose its URL to the provider.
            class UploadProxy:
                name = photo_field.name
                size = photo_field.size
                content_type = mimetypes.guess_type(photo_field.name)[0] or "image/jpeg"
                def read(self):
                    photo_field.open("rb")
                    data = photo_field.read()
                    photo_field.close()
                    return data
            model_image = _data_uri(UploadProxy())
        else:
            photo = request.FILES.get("photo")
            if not photo:
                raise ValidationError("Upload a full-body photo to continue.")
            model_image = _data_uri(photo)

        front = product.images.filter(view="front").first() or product.images.first()
        if not front:
            raise ValidationError("This product needs a front photo before virtual try-on is available.")
        garment_image = _field_data_uri(front.image)

        payload = {
            "model_name": settings.FASHN_MODEL or "tryon-v1.6",
            "inputs": {
                "model_image": model_image,
                "garment_image": garment_image,
                "category": "auto",
                "moderation_level": "conservative",
                "mode": "balanced",
                "num_samples": 1,
                "output_format": "jpeg",
            },
        }
        try:
            response = requests.post(f"{FASHN_BASE}/run", json=payload, headers=_fashn_headers(), timeout=30)
            data = response.json()
        except (requests.RequestException, ValueError) as exc:
            raise ValidationError("The virtual try-on service is temporarily unavailable.") from exc
        if not response.ok or not data.get("id"):
            raise ValidationError("The virtual try-on could not be started. Please try again.")
        look = TryOnLook.objects.create(
            user_id=request.user.id if request.user.is_authenticated else None,
            session_key=session,
            product_id=product.id,
            product_name=product.name,
            product_slug=product.slug,
            provider_prediction_id=data["id"],
            color=str(request.data.get("color", ""))[:40],
            status=TryOnLook.Status.PENDING,
            outfit=[{"id": product.id, "name": product.name, "slug": product.slug}],
        )
        return Response(_serialize(look), status=status.HTTP_201_CREATED)


class TryOnDetailView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        look = _refresh_provider_status(_owned_look(request, pk))
        return Response(_serialize(look))

    def delete(self, request, pk):
        look = _owned_look(request, pk)
        look.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TryOnSaveView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        look = _owned_look(request, pk)
        look.is_saved = bool(request.data.get("saved"))
        look.save(update_fields=["is_saved"])
        return Response(_serialize(look))


class TryOnShareView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        look = _owned_look(request, pk)
        look.is_shared = bool(request.data.get("shared"))
        look.save(update_fields=["is_shared"])
        return Response(_serialize(look))


class TryOnLooksView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        looks = TryOnLook.objects.filter(**_owner_filter(request), is_saved=True)[:50]
        return Response([_serialize(look) for look in looks])


class SharedTryOnView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        try:
            look = TryOnLook.objects.get(share_token=token, is_shared=True, status=TryOnLook.Status.DONE)
        except TryOnLook.DoesNotExist:
            raise NotFound("This shared try-on is unavailable.")
        return Response(_serialize(look))
