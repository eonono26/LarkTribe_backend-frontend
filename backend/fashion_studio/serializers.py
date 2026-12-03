from rest_framework import serializers
from .models import ARScene, OutfitBoard, WardrobeItem


class WardrobeItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = WardrobeItem
        fields = ("id", "product_id", "color", "note", "created_at")
        read_only_fields = ("id", "created_at")


class OutfitBoardSerializer(serializers.ModelSerializer):
    class Meta:
        model = OutfitBoard
        fields = ("id", "name", "description", "product_ids", "is_public", "share_token", "created_at", "updated_at")
        read_only_fields = ("id", "share_token", "created_at", "updated_at")

    def validate_product_ids(self, value):
        if not isinstance(value, list) or not value or len(value) > 8:
            raise serializers.ValidationError("Choose between 1 and 8 catalogue products.")
        try:
            ids = list(dict.fromkeys(int(item) for item in value))
        except (TypeError, ValueError):
            raise serializers.ValidationError("Product IDs must be integers.")
        return ids


class ARSceneSerializer(serializers.ModelSerializer):
    product_slug = serializers.SerializerMethodField()

    def get_product_slug(self, obj):
        if not obj.product_id:
            return None
        from catalog.models import Product
        return Product.objects.filter(pk=obj.product_id, status=Product.Status.ACTIVE).values_list("slug", flat=True).first()

    class Meta:
        model = ARScene
        fields = ("id", "title", "slug", "description", "product_id", "product_slug", "marker_code",
                  "model_url", "model_usdz_url", "video_url", "poster_url", "cta_label", "active")
