import uuid

from django.utils import timezone
from django.db import models
from django.shortcuts import get_object_or_404
from rest_framework import permissions, views, viewsets, parsers, status
from rest_framework.response import Response
from catalog.models import Product
from catalog.serializers import ProductListSerializer
from .models import (
    RunwayCollection, RunwayLook, WardrobeItem, OutfitBoard,
    OutfitPlannerItem, CommunityLook, CommunityVote,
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
        return Response({
            "wardrobe": True,
            "outfit_builder": True,
            "stylist": True,
            "fashion_lens": True,
            "weekly_planner": True,
            "style_community": True,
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
