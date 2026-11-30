import csv
import math
import secrets
from decimal import Decimal, InvalidOperation
from django.db.models import Count

import requests
from django.conf import settings
from django.http import HttpResponse
from rest_framework import permissions, status, views
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from catalog.models import Product
from catalog.serializers import ProductListSerializer
from analytics.models import BehaviorEvent
from orders import mpesa


def _haversine_km(lat1, lon1, lat2, lon2):
    radius = 6371.0
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dp = math.radians(float(lat2) - float(lat1))
    dl = math.radians(float(lon2) - float(lon1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return radius * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _city_for_coordinates(lat, lng):
    if not settings.GOOGLE_MAPS_API_KEY:
        return ""
    try:
        response = requests.get(
            "https://maps.googleapis.com/maps/api/geocode/json",
            params={"latlng": f"{lat},{lng}", "key": settings.GOOGLE_MAPS_API_KEY},
            timeout=4,
        )
        response.raise_for_status()
        results = response.json().get("results", [])
        for result in results:
            for part in result.get("address_components", []):
                if any(t in part.get("types", []) for t in ("locality", "postal_town", "administrative_area_level_2")):
                    return part.get("long_name", "")
    except (requests.RequestException, ValueError):
        return ""
    return ""


def _feed_allowed(request):
    expected = settings.CATALOG_FEED_TOKEN
    supplied = request.query_params.get("token", "")
    return not expected or secrets.compare_digest(expected, supplied)


def _product_image(product, request):
    image = next(iter(product.images.all()), None)
    if not image:
        return ""
    try:
        url = image.image.url
        return request.build_absolute_uri(url) if url.startswith("/") else url
    except (ValueError, AttributeError):
        return ""


def _catalog_feed(request, platform):
    if not _feed_allowed(request):
        return HttpResponse("Forbidden", status=403)
    products = Product.objects.filter(status=Product.Status.ACTIVE).select_related(
        "category", "brand"
    ).prefetch_related("images").order_by("-updated_at")[:10000]
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'inline; filename="larktribe-{platform}-catalog.csv"'
    writer = csv.writer(response)
    if platform == "meta":
        writer.writerow(["id", "title", "description", "availability", "condition", "price", "link", "image_link", "brand", "google_product_category"])
    else:
        writer.writerow(["sku_id", "title", "description", "availability", "condition", "price", "image_link", "product_url", "brand", "category"])
    for product in products:
        image_url = _product_image(product, request)
        if not image_url:
            continue
        availability = "in stock" if product.stock > 0 else "out of stock"
        price = f"{product.price} KES"
        product_url = f"{settings.PUBLIC_SITE_URL}/product/{product.slug}"
        brand = product.brand.name if product.brand_id else "LarkTribe"
        row = [
            product.sku or product.id, product.name, product.description[:5000],
            availability, "new", price, image_url, product_url, brand,
            product.category.name if product.category_id else "",
        ]
        if platform == "meta":
            writer.writerow([row[0], row[1], row[2], row[3], row[4], row[5], row[7], row[6], row[8], row[9]])
        else:
            writer.writerow(row)
    return response


class PublicConfigView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "meta_pixel_id": settings.META_PIXEL_ID,
            "tiktok_pixel_id": settings.TIKTOK_PIXEL_ID,
            "whatsapp_number": settings.WHATSAPP_BUSINESS_NUMBER,
            "social": {
                "instagram": settings.INSTAGRAM_URL,
                "facebook": settings.FACEBOOK_URL,
                "tiktok": settings.TIKTOK_URL,
            },
            "payments": {
                "mpesa": mpesa.is_configured(),
                "card_providers": ["stripe"] if settings.STRIPE_SECRET_KEY and settings.STRIPE_WEBHOOK_SECRET else [],
                "cod": True,
            },
            "features": {
                "tryon": bool(settings.FASHN_API_KEY),
                "viewer_360": True,
                "geolocation": True,
            },
        })


class MetaCatalogFeedView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return _catalog_feed(request, "meta")


class TikTokCatalogFeedView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return _catalog_feed(request, "tiktok")


class DeliveryEstimateView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        try:
            lat = float(request.query_params["lat"])
            lng = float(request.query_params["lng"])
            subtotal = Decimal(request.query_params.get("subtotal", "0"))
        except (KeyError, TypeError, ValueError, InvalidOperation):
            raise ValidationError("A valid delivery latitude, longitude and subtotal are required.")
        if not (-90 <= lat <= 90 and -180 <= lng <= 180) or subtotal < 0:
            raise ValidationError("Delivery location or subtotal is invalid.")

        distance = 0.0
        if settings.STORE_LATITUDE and settings.STORE_LONGITUDE:
            distance = _haversine_km(settings.STORE_LATITUDE, settings.STORE_LONGITUDE, lat, lng)
        standard_fee = settings.DELIVERY_BASE_FEE_KES + (Decimal(str(distance)) * settings.DELIVERY_PER_KM_KES)
        free = subtotal >= settings.DELIVERY_FREE_THRESHOLD_KES
        fee = Decimal("0") if free else standard_fee
        pickup_distance = None
        if settings.PICKUP_POINT_LATITUDE and settings.PICKUP_POINT_LONGITUDE:
            pickup_distance = _haversine_km(settings.PICKUP_POINT_LATITUDE, settings.PICKUP_POINT_LONGITUDE, lat, lng)

        pickup = {
            "id": None,
            "name": settings.PICKUP_POINT_NAME,
            "address": settings.PICKUP_POINT_ADDRESS,
            "city": settings.PICKUP_POINT_CITY,
            "distance_km": round(pickup_distance or 0, 1),
            "opening_hours": settings.PICKUP_POINT_OPENING_HOURS,
        }
        return Response({
            "distance_km": round(distance, 1),
            "fee": float(fee),
            "standard_fee": float(standard_fee),
            "free_shipping": free,
            "eta": settings.DELIVERY_ETA_BASE,
            "city": _city_for_coordinates(lat, lng) or settings.STORE_CITY,
            "pickup_point": pickup,
        })


class LocationPingView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            lat, lng = float(request.data["lat"]), float(request.data["lng"])
        except (KeyError, TypeError, ValueError):
            raise ValidationError("Valid coordinates are required.")
        if not (-90 <= lat <= 90 and -180 <= lng <= 180):
            raise ValidationError("Coordinates are outside valid ranges.")
        city = _city_for_coordinates(lat, lng)
        if city:
            if not request.session.session_key:
                request.session.save()
            BehaviorEvent.objects.create(
                user=request.user if request.user.is_authenticated else None,
                session_key=request.session.session_key or "",
                event_type="location_ping",
                city=city[:100],
                metadata={"source": "consented_geolocation"},
            )
        return Response({"city": city or None})


class PopularNearView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        city = request.query_params.get("city", "").strip()
        if not city and request.query_params.get("lat") and request.query_params.get("lng"):
            city = _city_for_coordinates(request.query_params["lat"], request.query_params["lng"])
        limit = min(max(int(request.query_params.get("limit", 12)), 1), 30)
        products = []
        if city:
            popular_ids = list(
                BehaviorEvent.objects.filter(
                    city__iexact=city,
                    event_type__in=["product_view", "click", "cart_add"],
                    product__status=Product.Status.ACTIVE,
                ).values("product_id").order_by().annotate(
                    signals=Count("id")
                ).order_by("-signals").values_list("product_id", flat=True)[:limit]
            )
            if popular_ids:
                products = list(Product.objects.filter(id__in=popular_ids, status=Product.Status.ACTIVE).select_related("vendor", "category", "brand").prefetch_related("images", "variants", "age_groups"))
                products.sort(key=lambda p: popular_ids.index(p.id))
        if not products:
            products = list(Product.objects.filter(status=Product.Status.ACTIVE).select_related("vendor", "category", "brand").prefetch_related("images", "variants", "age_groups").order_by("-is_featured", "-rating_avg", "-created_at")[:limit])
        return Response({
            "city": city or None,
            "results": ProductListSerializer(products, many=True, context={"request": request}).data,
        })
