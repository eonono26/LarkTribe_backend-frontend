from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import RunwayPublicListView, AdminRunwayCollectionViewSet, AdminRunwayLookViewSet

router = DefaultRouter()
router.register("admin/runway/collections", AdminRunwayCollectionViewSet, basename="admin-runway-collection")
router.register("admin/runway/looks", AdminRunwayLookViewSet, basename="admin-runway-look")

urlpatterns = [
    path("runway/collections/", RunwayPublicListView.as_view(), name="runway-public-collections"),
    path("", include(router.urls)),
]
