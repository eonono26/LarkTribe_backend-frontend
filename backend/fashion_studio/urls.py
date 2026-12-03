from django.urls import path
from .views import (
    ARSceneListView,
    ARSceneQRView,
    FashionStudioConfigView,
    OutfitDetailView,
    OutfitListCreateView,
    OutfitTryOnCreateView,
    OutfitTryOnListView,
    OutfitTryOnDetailView,
    OutfitTryOnWebhookView,
    PublicOutfitView,
    QRProductResolveView,
    StylistView,
    WardrobeItemDetailView,
    WardrobeListCreateView,
)

urlpatterns = [
    path("config/", FashionStudioConfigView.as_view(), name="fashion-studio-config"),
    path("wardrobe/", WardrobeListCreateView.as_view(), name="fashion-wardrobe"),
    path("wardrobe/<int:pk>/", WardrobeItemDetailView.as_view(), name="fashion-wardrobe-detail"),
    path("outfits/", OutfitListCreateView.as_view(), name="fashion-outfits"),
    path("outfits/<int:pk>/", OutfitDetailView.as_view(), name="fashion-outfit-detail"),
    path("outfits/shared/<uuid:token>/", PublicOutfitView.as_view(), name="fashion-outfit-shared"),
    path("ar/scenes/", ARSceneListView.as_view(), name="fashion-ar-scenes"),
    path("ar/scenes/<slug:slug>/qr.svg", ARSceneQRView.as_view(), name="fashion-ar-scene-qr"),
    path("qr/resolve/", QRProductResolveView.as_view(), name="fashion-qr-resolve"),
    path("stylist/", StylistView.as_view(), name="fashion-stylist"),
    path("outfit-tryon/", OutfitTryOnCreateView.as_view(), name="fashion-outfit-tryon"),
    path("outfit-tryon/jobs/", OutfitTryOnListView.as_view(), name="fashion-outfit-tryon-jobs"),
    path("outfit-tryon/webhook/", OutfitTryOnWebhookView.as_view(), name="fashion-outfit-tryon-webhook"),
    path("outfit-tryon/<int:pk>/", OutfitTryOnDetailView.as_view(), name="fashion-outfit-tryon-detail"),
]
