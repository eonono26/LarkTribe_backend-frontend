import base64
import json
import os
import uuid
import requests

from django.utils import timezone
from django.db import models
from django.shortcuts import get_object_or_404
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from rest_framework import permissions, views, viewsets, parsers, status
from rest_framework.response import Response
from catalog.models import Product
from catalog.serializers import ProductListSerializer
from .models import (
    RunwayCollection, RunwayLook, WardrobeItem, OutfitBoard,
    OutfitTryOnJob, OutfitPlannerItem, CommunityLook, CommunityVote,
)
from .serializers import RunwayCollectionPublicSerializer, RunwayCollectionAdminSerializer, RunwayLookAdminSerializer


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


def _product_payload(product, request):
    return ProductListSerializer(product, context={"request": request}).data


def _active_products(product_ids):
    ids = []
    for value in product_ids:
        try:
            number = int(value)
        except (TypeError, ValueError):
            continue
        if number not in ids:
            ids.append(number)
    products = Product.objects.filter(pk__in=ids, status=Product.Status.ACTIVE).select_related(
        "vendor", "category", "category__department", "brand"
    ).prefetch_related("images", "variants", "age_groups")
    found = {product.pk for product in products}
    return ids, products, found


class FashionStudioConfigView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        enabled = bool(os.environ.get("FASHN_API_KEY")) and os.environ.get("FASHN_AGENT_ENABLED", "false").lower() in ("1", "true", "yes")
        return Response({
            "wardrobe": True,
            "outfit_builder": True,
            "stylist": True,
            "fashion_lens": True,
            "weekly_planner": True,
            "style_community": True,
            "multi_garment_ai_tryon": enabled,
            "tryon_provider": "FASHN Agent Images" if enabled else None,
            "max_tryon_garments": 5,
        })


class WardrobeView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        rows = WardrobeItem.objects.filter(user_id=request.user.id)
        ids = [row.product_id for row in rows]
        products = Product.objects.filter(pk__in=ids, status=Product.Status.ACTIVE).select_related(
            "vendor", "category", "category__department", "brand"
        ).prefetch_related("images", "variants", "age_groups")
        by_id = {p.pk: p for p in products}
        return Response([{
            "id": row.id, "product_id": row.product_id, "color": row.color,
            "note": row.note, "created_at": row.created_at,
            "product": _product_payload(by_id[row.product_id], request) if row.product_id in by_id else None,
        } for row in rows if row.product_id in by_id])

    def post(self, request):
        try:
            product_id = int(request.data.get("product_id"))
        except (TypeError, ValueError):
            return Response({"detail": "A valid product_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        if not Product.objects.filter(pk=product_id, status=Product.Status.ACTIVE).exists():
            return Response({"detail": "This product is not available."}, status=status.HTTP_404_NOT_FOUND)
        color = str(request.data.get("color") or "")[:60]
        note = str(request.data.get("note") or "")[:240]
        row, created = WardrobeItem.objects.get_or_create(
            user_id=request.user.id, product_id=product_id, color=color,
            defaults={"note": note},
        )
        if not created and note and row.note != note:
            row.note = note
            row.save(update_fields=["note"])
        return Response({"id": row.id, "product_id": row.product_id, "created": created},
                         status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class WardrobeItemDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        row = get_object_or_404(WardrobeItem, pk=pk, user_id=request.user.id)
        row.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OutfitBoardView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        rows = OutfitBoard.objects.filter(user_id=request.user.id)
        return Response([{
            "id": row.id, "name": row.name, "description": row.description,
            "product_ids": row.product_ids, "is_public": row.is_public,
            "share_token": str(row.share_token) if row.share_token else "",
            "created_at": row.created_at, "updated_at": row.updated_at,
        } for row in rows])

    def post(self, request):
        ids, products, found = _active_products(request.data.get("product_ids") or [])
        if not ids or len(ids) > 8 or found != set(ids):
            return Response({"detail": "Choose between 1 and 8 active catalogue products."}, status=status.HTTP_400_BAD_REQUEST)
        name = str(request.data.get("name") or "My outfit").strip()[:120]
        description = str(request.data.get("description") or "")[:500]
        is_public = request.data.get("is_public") is True
        row = OutfitBoard.objects.create(
            user_id=request.user.id, name=name or "My outfit", description=description,
            product_ids=ids, is_public=is_public, share_token=uuid.uuid4() if is_public else None,
        )
        return Response({
            "id": row.id, "name": row.name, "description": row.description,
            "product_ids": row.product_ids, "is_public": row.is_public,
            "share_token": str(row.share_token) if row.share_token else "",
            "created_at": row.created_at,
        }, status=status.HTTP_201_CREATED)


class OutfitBoardDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        row = get_object_or_404(OutfitBoard, pk=pk, user_id=request.user.id)
        row.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SharedOutfitView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        row = get_object_or_404(OutfitBoard, share_token=token, is_public=True)
        ids, products, found = _active_products(row.product_ids)
        return Response({
            "id": row.id, "name": row.name, "description": row.description,
            "product_ids": ids,
            "products": ProductListSerializer(products, many=True, context={"request": request}).data,
            "created_at": row.created_at,
        })


class FashionStylistView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        queryset = Product.objects.filter(status=Product.Status.ACTIVE).select_related(
            "vendor", "category", "category__department", "brand"
        ).prefetch_related("images", "variants", "age_groups")
        category = str(request.data.get("category") or "").strip()
        gender = str(request.data.get("gender") or "").strip()
        occasion = str(request.data.get("occasion") or "Everyday").strip()
        if category:
            queryset = queryset.filter(models.Q(category__name__icontains=category) | models.Q(name__icontains=category))
        if gender in ("boys", "girls", "unisex"):
            queryset = queryset.filter(gender__in=[gender, "unisex"])
        max_price = request.data.get("max_price")
        if max_price not in (None, ""):
            try:
                queryset = queryset.filter(price__lte=max(0, float(max_price)))
            except (TypeError, ValueError):
                return Response({"detail": "Enter a valid maximum price."}, status=status.HTTP_400_BAD_REQUEST)
        products = queryset.order_by("-is_featured", "-created_at")[:24]
        return Response({
            "occasion": occasion,
            "message": "A curated edit for " + (occasion or "your day") + ".",
            "products": ProductListSerializer(products, many=True, context={"request": request}).data,
        })


class OutfitPlannerView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    valid_days = {value for value, label in OutfitPlannerItem.Day.choices}

    def get(self, request):
        rows = OutfitPlannerItem.objects.filter(user_id=request.user.id)
        return Response([{"id": row.id, "day": row.day, "product_id": row.product_id, "created_at": row.created_at} for row in rows])

    def post(self, request):
        day = str(request.data.get("day") or "")
        try:
            product_id = int(request.data.get("product_id"))
        except (TypeError, ValueError):
            return Response({"detail": "A valid product_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        if day not in self.valid_days:
            return Response({"detail": "Choose a valid day of the week."}, status=status.HTTP_400_BAD_REQUEST)
        if not Product.objects.filter(pk=product_id, status=Product.Status.ACTIVE).exists():
            return Response({"detail": "This product is not available."}, status=status.HTTP_404_NOT_FOUND)
        row, created = OutfitPlannerItem.objects.get_or_create(user_id=request.user.id, day=day, product_id=product_id)
        return Response({"id": row.id, "day": row.day, "product_id": row.product_id},
                         status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class OutfitPlannerItemDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        row = get_object_or_404(OutfitPlannerItem, pk=pk, user_id=request.user.id)
        row.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CommunityLookView(views.APIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get(self, request):
        rows = CommunityLook.objects.filter(is_public=True)[:60]
        return Response([{
            "id": row.id, "name": row.name, "occasion": row.occasion,
            "product_ids": row.product_ids, "votes": row.votes.count(),
            "voted": request.user.is_authenticated and row.votes.filter(user_id=request.user.id).exists(),
            "created_at": row.created_at,
        } for row in rows])

    def post(self, request):
        if not request.user.is_authenticated:
            return Response({"detail": "Sign in to publish a community look."}, status=status.HTTP_401_UNAUTHORIZED)
        ids, products, found = _active_products(request.data.get("product_ids") or [])
        if not ids or len(ids) > 8 or found != set(ids):
            return Response({"detail": "Choose between 1 and 8 active catalogue products."}, status=status.HTTP_400_BAD_REQUEST)
        row = CommunityLook.objects.create(
            user_id=request.user.id,
            name=str(request.data.get("name") or "Community look")[:120],
            occasion=str(request.data.get("occasion") or "")[:80],
            product_ids=ids,
            is_public=True,
        )
        return Response({"id": row.id, "name": row.name, "occasion": row.occasion,
                         "product_ids": ids, "votes": 0, "voted": False},
                        status=status.HTTP_201_CREATED)


class CommunityVoteView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        look = get_object_or_404(CommunityLook, pk=pk, is_public=True)
        vote = CommunityVote.objects.filter(look=look, user_id=request.user.id).first()
        if vote:
            vote.delete()
            voted = False
        else:
            CommunityVote.objects.create(look=look, user_id=request.user.id)
            voted = True
        return Response({"look_id": look.id, "votes": look.votes.count(), "voted": voted})


class OutfitTryOnCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser]

    def post(self, request):
        api_key = os.environ.get("FASHN_API_KEY", "")
        enabled = os.environ.get("FASHN_AGENT_ENABLED", "false").lower() in ("1", "true", "yes")
        if not api_key or not enabled:
            return Response({"detail": "Multi-garment AI try-on is not enabled."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if str(request.data.get("consent", "")).lower() not in ("true", "1", "yes"):
            return Response({"detail": "Explicit photo consent is required."}, status=status.HTTP_400_BAD_REQUEST)
        photo = request.FILES.get("photo")
        if not photo:
            return Response({"detail": "A person photo is required."}, status=status.HTTP_400_BAD_REQUEST)
        if photo.size > 7 * 1024 * 1024:
            return Response({"detail": "Choose an image smaller than 7 MB."}, status=status.HTTP_400_BAD_REQUEST)
        if photo.content_type not in ("image/jpeg", "image/png", "image/webp"):
            return Response({"detail": "Use a JPEG, PNG or WebP image."}, status=status.HTTP_400_BAD_REQUEST)
        raw_ids = request.data.get("product_ids", [])
        if isinstance(raw_ids, str):
            try:
                raw_ids = json.loads(raw_ids)
            except ValueError:
                return Response({"detail": "product_ids must be a JSON list."}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(raw_ids, list) or len(raw_ids) < 2 or len(raw_ids) > 5:
            return Response({"detail": "Choose between 2 and 5 garments for a complete outfit."}, status=status.HTTP_400_BAD_REQUEST)
        ids, products, found = _active_products(raw_ids)
        if len(ids) != len(raw_ids) or found != set(ids):
            return Response({"detail": "Every selected garment must be an active catalogue product."}, status=status.HTTP_400_BAD_REQUEST)
        serialized = ProductListSerializer(products, many=True, context={"request": request}).data
        garment_urls = [item.get("image_url") or item.get("image") for item in serialized]
        if any(not url for url in garment_urls):
            return Response({"detail": "Every selected garment needs a catalogue image before try-on."}, status=status.HTTP_400_BAD_REQUEST)
        mime = photo.content_type or "image/jpeg"
        person_uri = "data:" + mime + ";base64," + base64.b64encode(photo.read()).decode("ascii")
        payload = {
            "prompt": "Dress the person in the first image in the complete outfit made from every garment in the following images. Combine all selected clothing naturally as one coordinated outfit, preserve the person's identity, body proportions and pose, and create one realistic full-body fashion photograph.",
            "images": [person_uri] + garment_urls,
            "resolution": "1k",
        }
        try:
            response = requests.post(
                "https://api.fashn.ai/v1/agent/images/run",
                headers={"Authorization": "Bearer " + api_key, "Content-Type": "application/json"},
                json=payload,
                timeout=45,
            )
            if response.status_code >= 400:
                detail = response.json().get("error") or response.text[:500]
                return Response({"detail": "FASHN could not start the preview: " + str(detail)}, status=status.HTTP_502_BAD_GATEWAY)
            data = response.json()
            run_id = data.get("id")
            if not run_id:
                return Response({"detail": "The try-on provider did not return a run ID."}, status=status.HTTP_502_BAD_GATEWAY)
            job = OutfitTryOnJob.objects.create(
                user_id=request.user.id, provider_run_id=run_id, product_ids=ids,
                product_names=[item.get("name", "") for item in serialized],
                status=OutfitTryOnJob.Status.PENDING,
            )
            return Response({"id": job.id, "status": job.status, "product_ids": ids}, status=status.HTTP_202_ACCEPTED)
        except requests.RequestException as exc:
            return Response({"detail": "Could not connect to the try-on provider: " + str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


class OutfitTryOnJobsView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        rows = OutfitTryOnJob.objects.filter(user_id=request.user.id)[:30]
        return Response([{
            "id": row.id, "status": row.status, "product_ids": row.product_ids,
            "product_names": row.product_names, "result_urls": row.result_urls,
            "error": row.error, "credits_used": row.credits_used, "created_at": row.created_at,
        } for row in rows])


class OutfitTryOnJobDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        job = get_object_or_404(OutfitTryOnJob, pk=pk, user_id=request.user.id)
        api_key = os.environ.get("FASHN_API_KEY", "")
        if job.status in (OutfitTryOnJob.Status.PENDING, OutfitTryOnJob.Status.PROCESSING) and api_key:
            try:
                response = requests.get(
                    "https://api.fashn.ai/v1/agent/status/" + job.provider_run_id,
                    headers={"Authorization": "Bearer " + api_key},
                    timeout=20,
                )
                response.raise_for_status()
                data = response.json()
                provider_status = data.get("status")
                if provider_status == "completed":
                    predictions = data.get("predictions") or []
                    urls = []
                    for prediction in predictions:
                        if prediction.get("status") == "completed":
                            urls.extend(prediction.get("results") or [])
                    job.provider_prediction_items = predictions
                    # FASHN result links are temporary CDN URLs. Copy successful
                    # outputs into LarkTribe's configured media storage so saved
                    # previews survive provider link expiry.
                    stored_urls = []
                    for image_index, image_url in enumerate(urls, start=1):
                        try:
                            image_response = requests.get(image_url, timeout=30)
                            image_response.raise_for_status()
                            image_name = "fashion-studio/tryon/" + str(job.id) + "-" + str(image_index) + ".png"
                            stored_name = default_storage.save(image_name, ContentFile(image_response.content))
                            stored_url = default_storage.url(stored_name)
                            if request and not stored_url.startswith("http"):
                                stored_url = request.build_absolute_uri(stored_url)
                            stored_urls.append(stored_url)
                        except requests.RequestException:
                            stored_urls.append(image_url)
                    job.result_urls = stored_urls
                    job.credits_used = int(data.get("credits_used") or 0)
                    job.status = OutfitTryOnJob.Status.DONE if urls else OutfitTryOnJob.Status.FAILED
                    if not urls:
                        job.error = "The provider completed without returning an image."
                    job.save(update_fields=["provider_prediction_items", "result_urls", "credits_used", "status", "error"])
                elif provider_status == "failed":
                    error = data.get("error") or {}
                    job.status = OutfitTryOnJob.Status.FAILED
                    job.error = error.get("message", "The provider could not create this preview.") if isinstance(error, dict) else str(error)
                    job.save(update_fields=["status", "error"])
                elif provider_status:
                    job.status = OutfitTryOnJob.Status.PROCESSING
                    job.save(update_fields=["status"])
            except requests.RequestException:
                pass
        return Response({
            "id": job.id, "status": job.status, "product_ids": job.product_ids,
            "product_names": job.product_names, "result_urls": job.result_urls,
            "error": job.error, "credits_used": job.credits_used, "created_at": job.created_at,
        })
