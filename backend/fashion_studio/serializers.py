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
    class Meta:
        model = ARScene
        fields = ("id", "title", "slug", "description", "product_id", "marker_code",
                  "model_url", "video_url", "poster_url", "cta_label", "active")
