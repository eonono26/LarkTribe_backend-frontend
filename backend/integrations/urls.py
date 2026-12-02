from django.urls import path
from .views import (
    PublicConfigView, AdminPaymentSettingsView, SiteBrandingView, MetaCatalogFeedView, TikTokCatalogFeedView,
    DeliveryEstimateView, LocationPingView, PopularNearView,
)

urlpatterns = [
    path("public-config/", PublicConfigView.as_view(), name="integrations-public-config"),\n    path("admin/payment-settings/", AdminPaymentSettingsView.as_view(), name="admin-payment-settings"),
    path("site-branding/", SiteBrandingView.as_view(), name="integrations-site-branding"),
    path("feeds/meta.csv", MetaCatalogFeedView.as_view(), name="meta-product-feed"),
    path("feeds/tiktok.csv", TikTokCatalogFeedView.as_view(), name="tiktok-product-feed"),
    path("delivery-estimate/", DeliveryEstimateView.as_view(), name="delivery-estimate"),
    path("location-ping/", LocationPingView.as_view(), name="location-ping"),
    path("popular-near/", PopularNearView.as_view(), name="popular-near"),
]
