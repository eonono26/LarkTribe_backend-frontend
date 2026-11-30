import math
from decimal import Decimal
from django.conf import settings


def haversine_km(lat1, lon1, lat2, lon2):
    radius = 6371.0
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dp = math.radians(float(lat2) - float(lat1))
    dl = math.radians(float(lon2) - float(lon1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return radius * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def delivery_quote(lat, lng, subtotal):
    distance = None
    if settings.STORE_LATITUDE and settings.STORE_LONGITUDE:
        distance = haversine_km(settings.STORE_LATITUDE, settings.STORE_LONGITUDE, lat, lng)
    standard_fee = settings.DELIVERY_BASE_FEE_KES + (
        Decimal(str(distance or 0)) * settings.DELIVERY_PER_KM_KES
    )
    free = Decimal(str(subtotal)) > settings.DELIVERY_FREE_THRESHOLD_KES
    fee = Decimal("0") if free else standard_fee
    return {
        "distance_km": round(distance, 1) if distance is not None else None,
        "fee": fee,
        "standard_fee": standard_fee,
        "free_shipping": free,
    }
