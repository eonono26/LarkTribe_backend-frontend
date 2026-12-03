import hmac
from io import BytesIO
from urllib.parse import parse_qs, quote, urlparse

import requests
import qrcode
from qrcode.image.svg import SvgPathImage
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.http import HttpResponse
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, views
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from catalog.models import Product, Product3DAsset
from catalog.serializers import ProductListSerializer
from .models import ARScene, OutfitBoard, OutfitTryOnJob, WardrobeItem
from .serializers import ARSceneSerializer, OutfitBoardSerializer, WardrobeItemSerializer
from tryon.views import _garment_data_uri, _upload_data_uri


def _products(ids, request):
    rows = Product.objects.filter(id__in=ids, status=Product.Status.ACTIVE)
    by_id = {item.id: item for item in rows}
    ordered = [by_id[item] for item in ids if item in by_id]
    return ordered


def _product_data(items, request):
    return ProductListSerializer(items, many=True, context={"request": request}).data


def _fashn_webhook_url():
    if not settings.FASHN_WEBHOOK_SECRET:
        return ""
    token = quote(settings.FASHN_WEBHOOK_SECRET, safe="")
    separator = "&" if "?" in settings.FASHN_WEBHOOK_URL else "?"
    return f"{settings.FASHN_WEBHOOK_URL}{separator}token={token}"


def _persist_agent_results(job, data):
    """Copy FASHN's short-lived CDN outputs into LarkTribe's persistent media storage."""
    provider_status = data.get("status")
    if provider_status == "failed":
        error = data.get("error") or {}
        if isinstance(error, dict):
            error = error.get("message") or error.get("name")
        job.status = OutfitTryOnJob.Status.FAILED
        job.error = str(error or "The outfit preview could not be completed.")
        job.credits_used = int(data.get("credits_used") or 0)
        job.save(update_fields=["status", "error", "credits_used"])
        return job

    if provider_status != "completed":
        job.status = OutfitTryOnJob.Status.PROCESSING
        job.save(update_fields=["status"])
        return job

    stored_urls = []
    for prediction in data.get("predictions") or []:
        if prediction.get("status") != "completed":
            continue
        for result_url in prediction.get("results") or []:
            parsed = urlparse(result_url)
            if parsed.scheme != "https" or parsed.hostname not in ("cdn.fashn.ai", "cdn.staging.fashn.ai"):
                raise ValueError("FASHN returned an untrusted result URL.")
            response = requests.get(result_url, timeout=(10, 60), stream=True)
            response.raise_for_status()
            content_type = (response.headers.get("Content-Type") or "").split(";", 1)[0].lower()
            extension = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}.get(content_type)
            if not extension:
                raise ValueError("FASHN returned an unsupported image format.")
            content = bytearray()
            for chunk in response.iter_content(64 * 1024):
                if chunk:
                    content.extend(chunk)
                    if len(content) > 25 * 1024 * 1024:
                        raise ValueError("Generated preview exceeds the 25 MB storage limit.")
            if not content:
                raise ValueError("FASHN returned an empty image.")
            path = f"fashion-studio/tryon/{job.user_id}/{job.id}/{len(stored_urls) + 1}.{extension}"
            saved_path = default_storage.save(path, ContentFile(bytes(content)))
            stored_urls.append(default_storage.url(saved_path))

    job.credits_used = int(data.get("credits_used") or 0)
    if stored_urls:
        job.result_urls = stored_urls
        job.status = OutfitTryOnJob.Status.DONE
        job.error = ""
    else:
        job.status = OutfitTryOnJob.Status.FAILED
        error = data.get("error") or {}
        if isinstance(error, dict):
            error = error.get("message") or error.get("name")
        job.error = str(error or "The provider completed without returning a usable image.")
    job.save(update_fields=["result_urls", "status", "error", "credits_used"])
    return job


class FashionStudioConfigView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "wardrobe": True,
            "outfit_builder": True,
            "catalogue_stylist": True,
            "qr_product_discovery": True,
            "curated_ar_scenes": True,
            "multi_garment_ai_tryon": bool(settings.FASHN_API_KEY and settings.FASHN_AGENT_ENABLED and settings.FASHN_WEBHOOK_SECRET),
            "multi_garment_note": "Full-outfit previews use FASHN Agent Images. The provider currently labels this API experimental and charges credits for generated outputs. Results are copied into LarkTribe storage; customer photo consent is required.",
            "physical_rfid_mirror": False,
        })


class WardrobeListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        entries = WardrobeItem.objects.filter(user_id=request.user.id)
        ids = [entry.product_id for entry in entries]
        products = {p.id: p for p in _products(ids, request)}
        data = []
        for entry in entries:
            product = products.get(entry.product_id)
            if product:
                data.append({
                    **WardrobeItemSerializer(entry).data,
                    "product": ProductListSerializer(product, context={"request": request}).data,
                })
        return Response(data)

    def post(self, request):
        try:
            product_id = int(request.data.get("product_id"))
        except (TypeError, ValueError):
            raise ValidationError("A valid product_id is required.")
        if not Product.objects.filter(id=product_id, status=Product.Status.ACTIVE).exists():
            raise ValidationError("This product is not available.")
        color = str(request.data.get("color", ""))[:60]
        note = str(request.data.get("note", ""))[:240]
        entry, created = WardrobeItem.objects.get_or_create(
            user_id=request.user.id, product_id=product_id, color=color,
            defaults={"note": note},
        )
        if not created and note != entry.note:
            entry.note = note
            entry.save(update_fields=["note"])
        return Response(WardrobeItemSerializer(entry).data,
                        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class WardrobeItemDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        entry = get_object_or_404(WardrobeItem, pk=pk, user_id=request.user.id)
        entry.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OutfitListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        boards = OutfitBoard.objects.filter(user_id=request.user.id)
        output = []
        for board in boards:
            products = _products(board.product_ids, request)
            output.append({
                **OutfitBoardSerializer(board).data,
                "products": _product_data(products, request),
            })
        return Response(output)

    def post(self, request):
        serializer = OutfitBoardSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product_ids = serializer.validated_data["product_ids"]
        products = _products(product_ids, request)
        if len(products) != len(set(product_ids)):
            raise ValidationError("One or more selected products are unavailable.")
        import uuid
        board = serializer.save(user_id=request.user.id, share_token=uuid.uuid4() if serializer.validated_data.get("is_public") else None)
        return Response({
            **OutfitBoardSerializer(board).data,
            "products": _product_data(products, request),
        }, status=status.HTTP_201_CREATED)


class OutfitDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        board = get_object_or_404(OutfitBoard, pk=pk, user_id=request.user.id)
        board.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ARSceneListView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        scenes = ARScene.objects.filter(active=True)
        marker = request.query_params.get("marker")
        if marker:
            scenes = scenes.filter(marker_code=marker)
        return Response(ARSceneSerializer(scenes, many=True).data)


class ARSceneQRView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        scene = get_object_or_404(ARScene, slug=slug, active=True)
        payload = f"https://larktribe.com/fashion-studio?qr={quote(f'LARKTRIBE-AR:{scene.marker_code}', safe='')}"
        code = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=8, border=4)
        code.add_data(payload)
        code.make(fit=True)
        image = code.make_image(image_factory=SvgPathImage)
        output = BytesIO()
        image.save(output)
        response = HttpResponse(output.getvalue(), content_type="image/svg+xml")
        response["Content-Disposition"] = "attachment; filename=" + scene.slug + "-qr.svg"
        return response


class QRProductResolveView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        code = (request.query_params.get("code") or "").strip()
        if not code or len(code) > 240:
            raise ValidationError("Scan a valid LarkTribe QR code.")
        # QR stickers use a canonical website URL so a phone camera opens the live scene.
        if "://" in code:
            parsed = urlparse(code)
            qr_value = parse_qs(parsed.query).get("qr", [])
            if qr_value:
                code = qr_value[0].strip()
                candidate = code
            else:
                candidate = parsed.path.rstrip("/").split("/")[-1]
        else:
            candidate = code
        if code.startswith("LARKTRIBE-AR:"):
            marker = code.split(":", 1)[1].strip()
            if not marker:
                raise ValidationError("This AR QR code has no marker identifier.")
            scene = get_object_or_404(ARScene, marker_code=marker, active=True)
            return Response({"type": "ar_scene", "scene": ARSceneSerializer(scene).data})
        product = get_object_or_404(Product, slug=candidate, status=Product.Status.ACTIVE)
        return Response({
            "type": "product",
            "product": ProductListSerializer(product, context={"request": request}).data,
            "product_url": f"/product/{product.slug}",
            "ar_available": bool(product.model_glb_url or Product3DAsset.objects.filter(product=product, status=Product3DAsset.Status.SUCCEEDED, model_glb_url__gt="").exists()),
        })


class StylistView(views.APIView):
    """Catalogue-grounded outfit suggestions; never invents stock, price or products."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        occasion = str(request.data.get("occasion", "")).strip()[:80]
        category = str(request.data.get("category", "")).strip()[:80]
        gender = str(request.data.get("gender", "")).strip().lower()
        budget = request.data.get("max_price")
        queryset = Product.objects.filter(status=Product.Status.ACTIVE, stock__gt=0)
        if category:
            queryset = queryset.filter(category__name__icontains=category)
        if gender in ("girls", "boys", "unisex"):
            queryset = queryset.filter(gender__in=[gender, "unisex"])
        if budget not in (None, ""):
            try:
                queryset = queryset.filter(price__lte=float(budget))
            except (TypeError, ValueError):
                raise ValidationError("Enter a valid maximum price.")
        items = list(queryset.select_related("category").order_by("-is_featured", "-created_at")[:12])
        return Response({
            "occasion": occasion,
            "message": ("Here are available catalogue pieces matching your filters. " +
                        "Choose pieces to build and save an outfit.") if items else
                        "No in-stock pieces match those filters. Try a broader category or budget.",
            "products": _product_data(items, request),
            "disclaimer": "Suggestions are based on currently listed LarkTribe products and stock. Availability can change.",
        })


class PublicOutfitView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        from uuid import UUID
        try:
            token = UUID(str(token))
        except ValueError:
            raise ValidationError("Invalid outfit share link.")
        board = get_object_or_404(OutfitBoard, share_token=token, is_public=True)
        return Response({
            **OutfitBoardSerializer(board).data,
            "products": _product_data(_products(board.product_ids, request), request),
        })


class OutfitTryOnCreateView(views.APIView):
    """Customer-consented multi-garment generation through the FASHN Agent API."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if not settings.FASHN_API_KEY or not settings.FASHN_AGENT_ENABLED or not settings.FASHN_WEBHOOK_SECRET:
            raise ValidationError("Multi-item AI try-on is not fully configured for this store.")
        if str(request.data.get("consent", "")).lower() not in ("true", "1", "yes"):
            raise ValidationError("Consent is required before processing your photo.")
        try:
            raw_ids = request.data.get("product_ids", [])
            if isinstance(raw_ids, str):
                import json
                raw_ids = json.loads(raw_ids)
            product_ids = list(dict.fromkeys(int(value) for value in raw_ids))
        except (TypeError, ValueError):
            raise ValidationError("Choose valid catalogue products.")
        if not 2 <= len(product_ids) <= 5:
            raise ValidationError("Choose between 2 and 5 garments for a complete outfit.")
        if OutfitTryOnJob.objects.filter(user_id=request.user.id, created_at__date=timezone.localdate()).count() >= 3:
            raise ValidationError("You have reached today's 3 multi-item outfit try-on limit.")

        photo = request.FILES.get("photo")
        if not photo:
            raise ValidationError("Upload a full-body photo first.")
        person_image = _upload_data_uri(photo)
        if person_image.split(";", 1)[0] not in ("data:image/jpeg", "data:image/png", "data:image/webp"):
            raise ValidationError("Use a JPG, PNG or WebP full-body photo.")

        products = _products(product_ids, request)
        if len(products) != len(product_ids):
            raise ValidationError("One or more selected products are unavailable.")
        images = [person_image]
        for product in products:
            garment, _ = _garment_data_uri(product.id)
            mime = garment.split(";", 1)[0]
            encoded = garment.split(",", 1)[1] if "," in garment else ""
            if mime not in ("data:image/jpeg", "data:image/png", "data:image/webp"):
                raise ValidationError(f"{product.name} needs a JPG, PNG or WebP product photo for AI try-on.")
            if len(encoded) * 3 // 4 > 10 * 1024 * 1024:
                raise ValidationError(f"The primary photo for {product.name} exceeds FASHN's 10 MB image limit.")
            images.append(garment)
        if len(images) > 6:
            raise ValidationError("FASHN accepts a maximum of six reference images per outfit.")

        prompt = (
            "Create one realistic full-body virtual fashion try-on. Image 1 is the customer's own person photo. "
            "Images 2 onward are the exact selected LarkTribe garments, in selection order. Dress the same person "
            "in one coordinated complete outfit using every selected garment together, not separate looks. "
            "Preserve the person's identity, face, body shape, skin tone, pose and original framing. "
            "Keep each garment's colour, silhouette, pattern, material appearance and visible details faithful "
            "to its reference image. Do not invent extra clothing, logos, accessories or text. "
            "Show the full outfit clearly against a clean neutral studio background."
        )
        webhook_url = _fashn_webhook_url()
        try:
            response = requests.post(
                "https://api.fashn.ai/v1/agent/images/run",
                params={"webhook_url": webhook_url} if webhook_url else None,
                json={"prompt": prompt, "images": images, "aspect_ratio": "3:4", "generation_mode": "balanced", "resolution": "1k"},
                headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}", "Content-Type": "application/json"},
                timeout=(10, 45),
            )
            data = response.json()
        except (requests.RequestException, ValueError) as exc:
            raise ValidationError("The outfit try-on service is temporarily unavailable. Please try again shortly.") from exc
        if not response.ok or not data.get("id"):
            error = data.get("error") if isinstance(data, dict) else None
            if isinstance(error, dict):
                error = error.get("message") or error.get("name")
            raise ValidationError(str(error or "The outfit try-on could not be started."))

        job = OutfitTryOnJob.objects.create(
            user_id=request.user.id,
            provider_run_id=data["id"],
            product_ids=[p.id for p in products],
            product_names=[p.name for p in products],
            status=OutfitTryOnJob.Status.PENDING,
        )
        # Handle an immediate terminal response defensively; normal /run responses are pending.
        if data.get("status") in ("completed", "failed"):
            try:
                _persist_agent_results(job, data)
            except (requests.RequestException, ValueError):
                job.status = OutfitTryOnJob.Status.PROCESSING
                job.save(update_fields=["status"])
        return Response(self.serialize(job), status=status.HTTP_201_CREATED)

    @staticmethod
    def serialize(job):
        return {
            "id": job.id,
            "status": job.status,
            "product_ids": job.product_ids,
            "product_names": job.product_names,
            "result_urls": job.result_urls,
            "error": job.error,
            "credits_used": job.credits_used,
            "created_at": job.created_at.isoformat(),
        }


class OutfitTryOnListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        jobs = OutfitTryOnJob.objects.filter(user_id=request.user.id)[:20]
        return Response([OutfitTryOnCreateView.serialize(job) for job in jobs])


class OutfitTryOnWebhookView(views.APIView):
    """Idempotent FASHN callback; token is a server-side secret, never exposed to shoppers."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        expected = settings.FASHN_WEBHOOK_SECRET
        supplied = request.query_params.get("token", "")
        if not expected or not hmac.compare_digest(expected, supplied):
            return Response({"detail": "Invalid webhook token."}, status=status.HTTP_403_FORBIDDEN)
        run_id = request.data.get("id")
        if not run_id:
            return Response({"detail": "Missing provider run ID."}, status=status.HTTP_400_BAD_REQUEST)
        job = get_object_or_404(OutfitTryOnJob, provider_run_id=run_id)
        if job.status in (OutfitTryOnJob.Status.DONE, OutfitTryOnJob.Status.FAILED):
            return Response({"received": True})
        try:
            _persist_agent_results(job, request.data)
        except (requests.RequestException, ValueError):
            return Response({"detail": "Result persistence failed; provider may retry."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({"received": True})


class OutfitTryOnDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        job = get_object_or_404(OutfitTryOnJob, pk=pk, user_id=request.user.id)
        if job.status in (OutfitTryOnJob.Status.PENDING, OutfitTryOnJob.Status.PROCESSING):
            try:
                response = requests.get(
                    f"https://api.fashn.ai/v1/agent/status/{job.provider_run_id}",
                    headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}"},
                    timeout=(10, 20),
                )
                if response.ok:
                    data = response.json()
                    if data.get("status") in ("completed", "failed"):
                        _persist_agent_results(job, data)
                    elif data.get("status") in ("processing", "queued", "starting", "in_queue", "in_progress"):
                        job.status = OutfitTryOnJob.Status.PROCESSING
                        job.save(update_fields=["status"])
            except (requests.RequestException, ValueError, TypeError):
                pass
            job.refresh_from_db()
        return Response(OutfitTryOnCreateView.serialize(job))
