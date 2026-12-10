from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CouponViewSet, CampaignViewSet, ShowcaseVideoViewSet, ValidateCouponView,
    AvailableCouponsView, MyCouponsView, ClaimCouponView, FeaturedCouponView, TopBarView,
    NewsletterSubscribeView, PublicHomepageSettingsView, AdminHomepageSettingsView,
)

router = DefaultRouter()
router.register("coupons", CouponViewSet, basename="coupon")
router.register("campaigns", CampaignViewSet, basename="campaign")
router.register("showcase-videos", ShowcaseVideoViewSet, basename="showcase-video")

urlpatterns = [
    path("homepage-settings/", PublicHomepageSettingsView.as_view(), name="public-homepage-settings"),
    path("admin/homepage-settings/", AdminHomepageSettingsView.as_view(), name="admin-homepage-settings"),
    path("newsletter/", NewsletterSubscribeView.as_view(), name="newsletter-subscribe"),
    path("validate-coupon/", ValidateCouponView.as_view(), name="validate-coupon"),
    path("top-bar/", TopBarView.as_view(), name="top-bar"),
    path("coupons/featured/", FeaturedCouponView.as_view(), name="coupons-featured"),
    path("coupons/available/", AvailableCouponsView.as_view(), name="coupons-available"),
    path("coupons/mine/", MyCouponsView.as_view(), name="coupons-mine"),
    path("coupons/claim/", ClaimCouponView.as_view(), name="coupons-claim"),
    path("", include(router.urls)),
]