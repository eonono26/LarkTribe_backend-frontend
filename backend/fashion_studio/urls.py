from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    RunwayPublicListView, AdminRunwayCollectionViewSet, AdminRunwayLookViewSet,
    FashionStudioConfigView, WardrobeView, WardrobeItemDetailView,
    OutfitBoardView, OutfitBoardDetailView, SharedOutfitView,
    FashionStylistView, OutfitPlannerView, OutfitPlannerItemDetailView,
    CommunityLookView, CommunityVoteView, OutfitTryOnCreateView,
    OutfitTryOnJobsView, OutfitTryOnJobDetailView,
)

router = DefaultRouter()
router.register("admin/runway/collections", AdminRunwayCollectionViewSet, basename="admin-runway-collection")
router.register("admin/runway/looks", AdminRunwayLookViewSet, basename="admin-runway-look")

urlpatterns = [
    path("config/", FashionStudioConfigView.as_view(), name="fashion-studio-config"),
    path("wardrobe/", WardrobeView.as_view(), name="fashion-studio-wardrobe"),
    path("wardrobe/<int:pk>/", WardrobeItemDetailView.as_view(), name="fashion-studio-wardrobe-detail"),
    path("outfits/", OutfitBoardView.as_view(), name="fashion-studio-outfits"),
    path("outfits/shared/<uuid:token>/", SharedOutfitView.as_view(), name="fashion-studio-shared-outfit"),
    path("outfits/<int:pk>/", OutfitBoardDetailView.as_view(), name="fashion-studio-outfit-detail"),
    path("stylist/", FashionStylistView.as_view(), name="fashion-studio-stylist"),
    path("planner/", OutfitPlannerView.as_view(), name="fashion-studio-planner"),
    path("planner/<int:pk>/", OutfitPlannerItemDetailView.as_view(), name="fashion-studio-planner-detail"),
    path("community/", CommunityLookView.as_view(), name="fashion-studio-community"),
    path("community/<int:pk>/vote/", CommunityVoteView.as_view(), name="fashion-studio-community-vote"),
    path("outfit-tryon/", OutfitTryOnCreateView.as_view(), name="fashion-studio-outfit-tryon"),
    path("outfit-tryon/jobs/", OutfitTryOnJobsView.as_view(), name="fashion-studio-outfit-tryon-jobs"),
    path("outfit-tryon/<int:pk>/", OutfitTryOnJobDetailView.as_view(), name="fashion-studio-outfit-tryon-detail"),
    path("runway/collections/", RunwayPublicListView.as_view(), name="runway-public-collections"),
    path("", include(router.urls)),
]
