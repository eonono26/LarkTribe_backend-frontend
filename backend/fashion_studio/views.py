from django.db import IntegrityError
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, views
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from catalog.models import Product
from catalog.serializers import ProductListSerializer
from ai_services.engines import recommendations
from .models import ARScene, OutfitBoard, WardrobeItem
from .serializers import ARSceneSerializer, OutfitBoardSerializer, WardrobeItemSerializer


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
            "multi_garment_ai_tryon": False,
            "multi_garment_note": "Multi-garment generation is not enabled until the configured try-on provider supports a verified multi-garment request. Single-item try-on remains available.",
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
        board = serializer.save(user_id=request.user.id)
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
            raise ValidationError("Scan a valid LarkTribe product QR code.")
        # Accept a product slug or a URL ending in /product/<slug> or /products/<slug>.
        from urllib.parse import urlparse
        candidate = code.rstrip("/").split("/")[-1] if "://" in code else code
        product = get_object_or_404(Product, slug=candidate, status=Product.Status.ACTIVE)
        return Response({
            "product": ProductListSerializer(product, context={"request": request}).data,
            "product_url": f"/product/{product.slug}",
            "ar_available": bool(getattr(product, "model_3d_url", None) or getattr(product, "model_glb_url", None)),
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
