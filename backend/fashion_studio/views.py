import requests
from django.conf import settings
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, views
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from catalog.models import Product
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
            "multi_garment_note": "Multi-item outfit try-on uses the experimental FASHN Agent and is opt-in via FASHN_AGENT_ENABLED=true. It can consume provider credits. Single-item try-on remains unchanged.",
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


class QRProductResolveView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        code = (request.query_params.get("code") or "").strip()
        if not code or len(code) > 240:
            raise ValidationError("Scan a valid LarkTribe QR code.")
        if code.startswith("LARKTRIBE-AR:"):
            marker = code.split(":", 1)[1].strip()
            if not marker:
                raise ValidationError("This AR QR code has no marker identifier.")
            scene = get_object_or_404(ARScene, marker_code=marker, active=True)
            return Response({"type": "ar_scene", "scene": ARSceneSerializer(scene).data})
        # Accept a product slug or a URL ending in /product/<slug> or /products/<slug>.
        if "://" in code:
            from urllib.parse import urlparse
            candidate = urlparse(code).path.rstrip("/").split("/")[-1]
        else:
            candidate = code
        product = get_object_or_404(Product, slug=candidate, status=Product.Status.ACTIVE)
        return Response({
            "type": "product",
            "product": ProductListSerializer(product, context={"request": request}).data,
            "product_url": f"/product/{product.slug}",
            "ar_available": bool(getattr(product, "model_glb_url", None)),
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
    """Opt-in async multi-garment generation via FASHN Agent; separate from stable v1.6."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if not settings.FASHN_API_KEY or not settings.FASHN_AGENT_ENABLED:
            raise ValidationError("Multi-item AI try-on is not enabled by the store yet.")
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
        images = [_upload_data_uri(photo)]
        products = _products(product_ids, request)
        if len(products) != len(product_ids):
            raise ValidationError("One or more selected products are unavailable.")
        for product in products:
            garment, _ = _garment_data_uri(product.id)
            images.append(garment)
        prompt = (
            "Create one realistic full-body virtual fashion try-on. Image 1 is the customer's own person photo. "
            "Images 2 onward are the exact selected LarkTribe garments. Dress the person in a coordinated complete outfit "
            "using all selected garments together, not as separate looks. Preserve the person's identity, face, body shape, "
            "skin tone, pose and original framing. Keep the garment colours, silhouette, patterns and visible details faithful "
            "to the reference product photos. Do not add unrelated clothing, logos, accessories or text. Use a clean neutral background."
        )
        try:
            response = requests.post(
                "https://api.fashn.ai/v1/agent/images/run",
                json={"prompt": prompt, "images": images, "aspect_ratio": "3:4", "generation_mode": "balanced"},
                headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}", "Content-Type": "application/json"},
                timeout=45,
            )
            data = response.json()
        except (requests.RequestException, ValueError) as exc:
            raise ValidationError("The outfit try-on service is temporarily unavailable.") from exc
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


class OutfitTryOnDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        job = get_object_or_404(OutfitTryOnJob, pk=pk, user_id=request.user.id)
        if job.status in (OutfitTryOnJob.Status.PENDING, OutfitTryOnJob.Status.PROCESSING):
            try:
                response = requests.get(
                    f"https://api.fashn.ai/v1/agent/status/{job.provider_run_id}",
                    headers={"Authorization": f"Bearer {settings.FASHN_API_KEY}"},
                    timeout=20,
                )
                data = response.json()
                if response.ok:
                    provider_status = data.get("status")
                    if provider_status == "processing":
                        job.status = OutfitTryOnJob.Status.PROCESSING
                    elif provider_status == "completed":
                        urls = []
                        for prediction in data.get("predictions") or []:
                            if prediction.get("status") == "completed":
                                urls.extend(prediction.get("results") or [])
                        job.result_urls = urls
                        job.credits_used = int(data.get("credits_used") or 0)
                        job.status = OutfitTryOnJob.Status.DONE if urls else OutfitTryOnJob.Status.FAILED
                        if not urls:
                            job.error = "The provider completed without returning an image."
                    elif provider_status == "failed":
                        error = data.get("error") or {}
                        job.error = str(error.get("message") or error.get("name") or "The outfit preview failed.")
                        job.credits_used = int(data.get("credits_used") or 0)
                        job.status = OutfitTryOnJob.Status.FAILED
                    job.save(update_fields=["status", "result_urls", "credits_used", "error"])
            except (requests.RequestException, ValueError, TypeError):
                pass
        return Response(OutfitTryOnCreateView.serialize(job))
