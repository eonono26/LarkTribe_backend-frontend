from django.utils import timezone
from django.db import models
from rest_framework import permissions, views, viewsets, parsers
from rest_framework.response import Response
from .models import RunwayCollection, RunwayLook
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
