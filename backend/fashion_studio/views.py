import hmac
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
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
from django.db import models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, views, viewsets, parsers
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from catalog.models import Product, Product3DAsset
from catalog.serializers import ProductListSerializer
from .models import ARScene, OutfitBoard, OutfitTryOnJob, WardrobeItem, RunwayCollection, RunwayLook
from .serializers import (ARSceneSerializer, OutfitBoardSerializer, WardrobeItemSerializer,
                          RunwayCollectionAdminSerializer, RunwayLookAdminSerializer,
                          RunwayCollectionPublicSerializer)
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
            if parsed.scheme != "https" or parsed.hostname not in ("cdn.fashn.ai", "cdn.staging.fashn.ai", "media.fashn.ai"):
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
            "multi_garment_ai_tryon": bool(settings.FASHN_API_KEY and settings.FASHN_AGENT_ENABLED),
            "multi_garment_note": "Each selected product gets its own fast FASHN virtual try-on image. Generations run in parallel; one credit is charged per successful image. Results are copied into LarkTribe storage; customer photo consent is required.",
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


def _persist_single_tryon_result(job, item, data):
    """Persist one completed FASHN v1.6 result under the matching product."""
    provider_status = data.get("status")
    item["credits_used"] = int(data.get("_credits_used", data.get("credits_used")) or 0)
    if provider_status == "failed":
        error = data.get("error") or {}
        if isinstance(error, dict):
            error = error.get("message") or error.get("name")
        item["status"] = "failed"
        item["error"] = str(error or "This product preview could not be generated.")
        return

    if provider_status != "completed":
        item["status"] = "processing"
        return

    output_urls = data.get("output") or []
    if not output_urls:
        item["status"] = "failed"
        item["error"] = "FASHN completed without returning an image."
        return

    result_url = output_urls[0]
    parsed = urlparse(result_url)
    if parsed.scheme != "https" or parsed.hostname not in ("cdn.fashn.ai", "media.fashn.ai"):
        raise ValueError("FASHN returned an untrusted result URL.")
    response = requests.get(result_url, timeout=(10, 45), stream=True)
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
    path = f"fashion-studio/tryon/{job.user_id}/{job.id}/product-{item['product_id']}.{extension}"
    saved_path = default_storage.save(path, ContentFile(bytes(content)))
    item["result_url"] = default_storage.url(saved_path)
    item["status"] = "completed"
    item["error"] = ""


def _refresh_individual_tryon_job(job):
    """Poll all per-product predictions concurrently and preserve product order."""
    items = list(job.provider_prediction_items or [])
    pending = [item for item in items if item.get("prediction_id") and item.get("status") in ("pending", "processing", "starting", "in_queue")]
    headers = {"Authorization": f"Bearer {settings.FASHN_API_KEY}"}

    def fetch(item):
        response = requests.get(
            f"https://api.fashn.ai/v1/status/{item['prediction_id']}",
            headers=headers,
            timeout=(8, 15),
        )
        response.raise_for_status()
        data = response.json()
        data["_credits_used"] = response.headers.get("X-Fashn-Credits-Used", data.get("credits_used", 0))
        return item, data

    if pending:
        with ThreadPoolExecutor(max_workers=min(5, len(pending))) as pool:
            futures = [pool.submit(fetch, item) for item in pending]
            for future in as_completed(futures):
                try:
                    item, data = future.result()
                    _persist_single_tryon_result(job, item, data)
                except (requests.RequestException, ValueError, TypeError) as exc:
                    # Keep transient polling/download errors retryable.
                    continue

    terminal = all(item.get("status") in ("completed", "failed") for item in items)
    successful = [item for item in items if item.get("status") == "completed" and item.get("result_url")]
    job.provider_prediction_items = items
    job.result_urls = [item.get("result_url") or "" for item in items]
    job.credits_used = sum(int(item.get("credits_used") or 0) for item in items)
    if terminal:
        job.status = OutfitTryOnJob.Status.DONE if successful else OutfitTryOnJob.Status.FAILED
        failures = [item.get("error") for item in items if item.get("status") == "failed" and item.get("error")]
        job.error = "; ".join(failures) if failures and successful else (failures[0] if failures else "")
    else:
        job.status = OutfitTryOnJob.Status.PROCESSING
    job.save(update_fields=["provider_prediction_items", "result_urls", "credits_used", "status", "error"])
    return job


class OutfitTryOnCreateView(views.APIView):
    """Customer-consented, parallel single-garment virtual try-on predictions."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if not settings.FASHN_API_KEY or not settings.FASHN_AGENT_ENABLED:
            raise ValidationError("AI try-on is not enabled for this store.")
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
            raise ValidationError("Choose between 2 and 5 garments for individual previews.")
        if OutfitTryOnJob.objects.filter(user_id=request.user.id, created_at__date=timezone.localdate()).count() >= 3:
            raise ValidationError("You have reached today's 3 multi-item outfit try-on limit.")

        products = _products(product_ids, request)
        if len(products) != len(product_ids):
            raise ValidationError("One or more selected products are unavailable.")

        # New clients provide one personal photo per selected garment. Keep the
        # legacy single-photo field working for older app versions.
        legacy_photo = request.FILES.get("photo")
        person_images = {}
        for product in products:
            photo = request.FILES.get(f"photo_{product.id}") or legacy_photo
            if not photo:
                raise ValidationError(f"Upload a full-body photo for {product.name}.")
            if hasattr(photo, "seek"):
                photo.seek(0)
            person_image = _upload_data_uri(photo)
            if person_image.split(";", 1)[0] not in ("data:image/jpeg", "data:image/png", "data:image/webp"):
                raise ValidationError(f"Use a JPG, PNG or WebP photo for {product.name}.")
            if len(person_image.split(",", 1)[1]) * 3 // 4 > 10 * 1024 * 1024:
                raise ValidationError(f"Your photo for {product.name} exceeds FASHN's 10 MB image limit.")
            person_images[product.id] = person_image

        garments = []
        for product in products:
            garment, _ = _garment_data_uri(product.id)
            mime = garment.split(";", 1)[0]
            encoded = garment.split(",", 1)[1] if "," in garment else ""
            if mime not in ("data:image/jpeg", "data:image/png", "data:image/webp"):
                raise ValidationError(f"{product.name} needs a JPG, PNG or WebP product photo for AI try-on.")
            if len(encoded) * 3 // 4 > 10 * 1024 * 1024:
                raise ValidationError(f"The primary photo for {product.name} exceeds FASHN's 10 MB image limit.")
            garments.append(garment)

        # One durable parent job; each selected product has its own independent prediction.
        job = OutfitTryOnJob.objects.create(
            user_id=request.user.id,
            provider_run_id=str(uuid.uuid4()),
            product_ids=[p.id for p in products],
            product_names=[p.name for p in products],
            status=OutfitTryOnJob.Status.PENDING,
            provider_prediction_items=[
                {"product_id": p.id, "product_name": p.name, "prediction_id": "", "status": "submitting",
                 "result_url": "", "error": "", "credits_used": 0}
                for p in products
            ],
        )

        def submit(item, garment, person_image):
            response = requests.post(
                "https://api.fashn.ai/v1/run",
                json={
                    "model_name": "tryon-v1.6",
                    "inputs": {
                        "model_image": person_image,
                        "garment_image": garment,
                        "category": "auto",
                        "garment_photo_type": "auto",
                        "mode": "performance",
                        "output_format": "jpeg",
                        "num_samples": 1,
                    },
                },
                headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}", "Content-Type": "application/json"},
                timeout=(8, 30),
            )
            data = response.json()
            if not response.ok or not data.get("id"):
                error = data.get("message") or data.get("error") or "FASHN could not start this product preview."
                if isinstance(error, dict):
                    error = error.get("message") or error.get("name") or str(error)
                return item, None, str(error)
            return item, data["id"], ""

        with ThreadPoolExecutor(max_workers=min(5, len(products))) as pool:
            futures = [
                pool.submit(submit, job.provider_prediction_items[index], garments[index], person_images[products[index].id])
                for index in range(len(products))
            ]
            for future in as_completed(futures):
                try:
                    item, prediction_id, error = future.result()
                except (requests.RequestException, ValueError, TypeError):
                    index = futures.index(future)
                    item = job.provider_prediction_items[index]
                    prediction_id = None
                    error = "FASHN could not start this preview. Please retry."
                if prediction_id:
                    item["prediction_id"] = prediction_id
                    item["status"] = "pending"
                else:
                    item["status"] = "failed"
                    item["error"] = error

        job.provider_prediction_items = sorted(
            job.provider_prediction_items, key=lambda item: product_ids.index(item["product_id"])
        )
        if all(item["status"] == "failed" for item in job.provider_prediction_items):
            job.status = OutfitTryOnJob.Status.FAILED
            job.error = job.provider_prediction_items[0].get("error") or "No product previews could be started."
        else:
            job.status = OutfitTryOnJob.Status.PROCESSING
        job.save(update_fields=["provider_prediction_items", "status", "error"])
        return Response(self.serialize(job), status=status.HTTP_201_CREATED)

    @staticmethod
    def serialize(job):
        items = job.provider_prediction_items or []
        return {
            "id": job.id,
            "status": job.status,
            "product_ids": job.product_ids,
            "product_names": job.product_names,
            "results": [
                {
                    "product_id": item.get("product_id"),
                    "product_name": item.get("product_name"),
                    "status": item.get("status"),
                    "result_url": item.get("result_url") or "",
                    "error": item.get("error") or "",
                }
                for item in items
            ],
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
    """Legacy Agent webhook handler retained for previously created jobs."""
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
        if job.provider_prediction_items:
            return Response({"received": True})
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
            if job.provider_prediction_items:
                _refresh_individual_tryon_job(job)
            else:
                # Continue polling historical Agent jobs created before this upgrade.
                try:
                    response = requests.get(
                        f"https://api.fashn.ai/v1/agent/status/{job.provider_run_id}",
                        headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}"},
                        timeout=(8, 15),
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


class IsStoreAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and (user.is_staff or getattr(user, "role", None) == "admin"))


class RunwayPublicListView(views.APIView):
    """Published, scheduled runway collections for the storefront."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        now = timezone.now()
        queryset = RunwayCollection.objects.filter(
            is_published=True,
        ).filter(
            models.Q(publish_at__isnull=True) | models.Q(publish_at__lte=now)
        ).filter(
            models.Q(unpublish_at__isnull=True) | models.Q(unpublish_at__gt=now)
        ).prefetch_related("looks", "looks__products", "looks__products__images",
                           "looks__products__variants", "looks__products__category",
                           "looks__products__category__department")
        category = request.query_params.get("category")
        if category in RunwayCollection.Category.values:
            queryset = queryset.filter(category=category)
        collection_slug = request.query_params.get("collection")
        if collection_slug:
            queryset = queryset.filter(slug=collection_slug)
        return Response(RunwayCollectionPublicSerializer(queryset, many=True, context={"request": request}).data)


class AdminRunwayCollectionViewSet(viewsets.ModelViewSet):
    queryset = RunwayCollection.objects.all().prefetch_related("looks")
    serializer_class = RunwayCollectionAdminSerializer
    permission_classes = [IsStoreAdmin]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]


class AdminRunwayLookViewSet(viewsets.ModelViewSet):
    queryset = RunwayLook.objects.all().select_related("collection").prefetch_related("products")
    serializer_class = RunwayLookAdminSerializer
    permission_classes = [IsStoreAdmin]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_queryset(self):
        queryset = super().get_queryset()
        collection_id = self.request.query_params.get("collection")
        if collection_id:
            queryset = queryset.filter(collection_id=collection_id)
        return queryset
