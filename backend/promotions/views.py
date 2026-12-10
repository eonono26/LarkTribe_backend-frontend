from django.utils import timezone
from rest_framework import viewsets, permissions, views, status
from rest_framework.response import Response
from orders.models import Coupon
from .models import Campaign, ShowcaseVideo, CouponClaim, NewsletterSubscriber, StorefrontDisplaySettings
from adminpanel.permissions import IsPlatformAdmin
from .serializers import (
    CouponSerializer, CampaignSerializer, ShowcaseVideoSerializer, CouponValidateSerializer,
    CouponWalletSerializer, CouponClaimSerializer,
)


class IsAdminOrVendor(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        u = request.user
        return u.is_authenticated and (u.is_staff or getattr(u, "role", None) in ("admin", "vendor"))


class CouponViewSet(viewsets.ModelViewSet):
    """Coupons & Promotions: admins/vendors create discount codes, anyone can validate one."""
    queryset = Coupon.objects.all()
    serializer_class = CouponSerializer
    permission_classes = [IsAdminOrVendor]


class CampaignViewSet(viewsets.ModelViewSet):
    """Homepage/category banners and email/push campaigns for the admin Promotions module."""
    serializer_class = CampaignSerializer
    permission_classes = [IsAdminOrVendor]

    def get_queryset(self):
        qs = Campaign.objects.all()
        if self.action == "list" and self.request.query_params.get("live") == "true":
            now = timezone.now()
            qs = qs.filter(active=True, starts_at__lte=now).exclude(ends_at__lt=now)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ShowcaseVideoViewSet(viewsets.ModelViewSet):
    """Standalone shoppable videos for the homepage 'Watch & shop' rail — own upload,
    not derived from department/category media."""
    serializer_class = ShowcaseVideoSerializer
    permission_classes = [IsAdminOrVendor]

    def get_queryset(self):
        qs = ShowcaseVideo.objects.select_related("product", "department").all()
        user = self.request.user
        if self.action == "list" and not (user.is_authenticated and user.is_staff):
            qs = qs.filter(active=True)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ValidateCouponView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = CouponValidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data["code"]
        subtotal = serializer.validated_data.get("subtotal") or 0
        now = timezone.now()
        try:
            coupon = Coupon.objects.get(code__iexact=code, active=True)
        except Coupon.DoesNotExist:
            return Response({"valid": False, "detail": "Invalid or expired coupon."}, status=status.HTTP_404_NOT_FOUND)
        if coupon.valid_until and coupon.valid_until < now:
            return Response({"valid": False, "detail": "This coupon has expired."}, status=status.HTTP_400_BAD_REQUEST)
        discount = float(coupon.amount_off) if coupon.amount_off else float(subtotal) * (coupon.percent_off or 0) / 100
        return Response({"valid": True, "code": coupon.code, "discount": round(discount, 2)})


class AvailableCouponsView(views.APIView):
    """Public, active coupons a signed-in customer can browse and save — the
    'My Coupons' page's top section. Flags coupons already saved by this user."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        qs = Coupon.objects.filter(active=True, is_public=True).exclude(valid_until__lt=now)
        claimed_ids = set(CouponClaim.objects.filter(user=request.user).values_list("coupon_id", flat=True))
        data = CouponWalletSerializer(qs, many=True, context={"claimed_ids": claimed_ids}).data
        return Response(data)


class MyCouponsView(views.APIView):
    """A signed-in customer's saved coupon wallet."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        claims = CouponClaim.objects.filter(user=request.user).select_related("coupon")
        return Response(CouponClaimSerializer(claims, many=True).data)


class ClaimCouponView(views.APIView):
    """Save a public coupon to the signed-in customer's wallet."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        code = request.data.get("code", "")
        try:
            coupon = Coupon.objects.get(code__iexact=code, active=True, is_public=True)
        except Coupon.DoesNotExist:
            return Response({"detail": "Invalid or unavailable coupon."}, status=status.HTTP_404_NOT_FOUND)
        claim, created = CouponClaim.objects.get_or_create(user=request.user, coupon=coupon)
        return Response(CouponClaimSerializer(claim).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class FeaturedCouponView(views.APIView):
    """Public: the best active, public, unexpired coupon — shown in the storefront top bar.
    Returns {"coupon": null} when none is live, so the bar simply hides the code."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        now = timezone.now()
        qs = (
            Coupon.objects.filter(active=True, is_public=True)
            .exclude(valid_until__lt=now)
            .order_by("-percent_off", "-amount_off", "-id")
        )
        coupon = qs.first()
        if not coupon:
            return Response({"coupon": None})
        return Response({"coupon": {
            "code": coupon.code,
            "percent_off": coupon.percent_off,
            "amount_off": coupon.amount_off,
        }})

class NewsletterSubscribeView(views.APIView):
    """POST {email, source?} — idempotent signup (re-subscribing reactivates)."""
    permission_classes = [permissions.AllowAny]
    throttle_scope = None

    def post(self, request):
        from django.core.exceptions import ValidationError
        from django.core.validators import validate_email
        email = (request.data.get("email") or "").strip().lower()
        try:
            validate_email(email)
        except ValidationError:
            return Response({"detail": "Enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
        source = str(request.data.get("source") or "web")[:20]
        sub, created = NewsletterSubscriber.objects.get_or_create(email=email, defaults={"source": source})
        if not created and not sub.is_active:
            sub.is_active = True
            sub.save(update_fields=["is_active"])
        return Response({"subscribed": True}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class TopBarView(views.APIView):
    """Public: everything the storefront top bar shows, in one light call.
    - strip: the newest LIVE campaign with style "strip" (Admin -> Promotions -> style Strip)
    - coupon: the featured public coupon (same rule as /coupons/featured/)
    Either can be null; the bar hides itself when both are."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        now = timezone.now()
        camp = (
            Campaign.objects.filter(style=Campaign.Style.STRIP, active=True, starts_at__lte=now)
            .exclude(ends_at__lt=now)
            .order_by("-created_at")
            .first()
        )
        strip = None
        if camp:
            strip = {"id": camp.id, "title": camp.title, "description": camp.description,
                     "link_url": camp.link_url, "cta_label": camp.cta_label}
        coupon = (
            Coupon.objects.filter(active=True, is_public=True)
            .exclude(valid_until__lt=now)
            .order_by("-percent_off", "-amount_off", "-id")
            .first()
        )
        return Response({
            "strip": strip,
            "coupon": {"code": coupon.code, "percent_off": coupon.percent_off, "amount_off": coupon.amount_off} if coupon else None,
        })


class PublicHomepageSettingsView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        settings_obj, _ = StorefrontDisplaySettings.objects.get_or_create(pk=1)
        return Response({
            "homepage_hero_enabled": settings_obj.homepage_hero_enabled,
            "homepage_3d_enabled": settings_obj.homepage_3d_enabled,
        })


class AdminHomepageSettingsView(views.APIView):
    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        settings_obj, _ = StorefrontDisplaySettings.objects.get_or_create(pk=1)
        return Response({
            "homepage_hero_enabled": settings_obj.homepage_hero_enabled,
            "homepage_3d_enabled": settings_obj.homepage_3d_enabled,
            "updated_at": settings_obj.updated_at,
        })

    def patch(self, request):
        settings_obj, _ = StorefrontDisplaySettings.objects.get_or_create(pk=1)
        allowed = ("homepage_hero_enabled", "homepage_3d_enabled")
        changed = []
        for field in allowed:
            if field in request.data:
                value = request.data[field]
                if not isinstance(value, bool):
                    return Response({field: "A true or false value is required."}, status=status.HTTP_400_BAD_REQUEST)
                setattr(settings_obj, field, value)
                changed.append(field)
        if changed:
            settings_obj.save(update_fields=changed + ["updated_at"])
        return Response({
            "homepage_hero_enabled": settings_obj.homepage_hero_enabled,
            "homepage_3d_enabled": settings_obj.homepage_3d_enabled,
            "updated_at": settings_obj.updated_at,
        })
