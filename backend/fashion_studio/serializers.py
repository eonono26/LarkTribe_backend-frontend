from rest_framework import serializers
from django.utils.text import slugify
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


class RunwayJSONField(serializers.JSONField):
    def to_internal_value(self, data):
        if isinstance(data, str):
            import json
            try:
                data = json.loads(data)
            except (TypeError, ValueError):
                raise serializers.ValidationError("Enter valid JSON.")
        return super().to_internal_value(data)


class RunwayProductIdListField(serializers.ListField):
    """
    Accept product IDs from both JSON and multipart form submissions.
    Multipart clients may encode the selected product as an ID or as an
    object containing its ID; normalize both before IntegerField validation.
    """
    def to_internal_value(self, data):
        import json

        # DRF's multipart parser may expose a single FormData field as
        # a one-item list, even when the field itself contains JSON text.
        # Unwrap that representation before parsing the JSON array.
        if isinstance(data, (list, tuple)) and len(data) == 1 and isinstance(data[0], str):
            wrapped = data[0].strip()
            if wrapped.startswith("[") or wrapped.startswith("{"):
                data = wrapped

        if isinstance(data, str):
            try:
                data = json.loads(data)
            except (TypeError, ValueError):
                raise serializers.ValidationError("Product IDs must be a JSON list.")

        if not isinstance(data, (list, tuple)):
            raise serializers.ValidationError("Product IDs must be a list.")

        normalized = []
        for item in data:
            if isinstance(item, dict):
                item = item.get("id", item.get("product_id"))
            if isinstance(item, bool) or item is None:
                raise serializers.ValidationError("Each product must have a valid numeric catalogue ID.")
            try:
                # Also handles numeric IDs delivered as strings by multipart forms.
                numeric_id = int(str(item).strip())
            except (TypeError, ValueError, OverflowError):
                raise serializers.ValidationError("Each product must have a valid numeric catalogue ID.")
            normalized.append(numeric_id)

        return super().to_internal_value(normalized)


class RunwayLookAdminSerializer(serializers.ModelSerializer):
    product_ids = RunwayProductIdListField(child=serializers.IntegerField(), required=False)
    pin_positions = RunwayJSONField(required=False)
    image_url = serializers.SerializerMethodField()

    class Meta:
        from .models import RunwayLook
        model = RunwayLook
        fields = ("id", "collection", "title", "image", "image_url", "alt_text",
                  "sort_order", "product_ids", "pin_positions", "created_at")
        read_only_fields = ("id", "image_url", "created_at")

    def get_image_url(self, obj):
        request = self.context.get("request")
        if not obj.image:
            return ""
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    def validate_product_ids(self, value):
        from catalog.models import Product
        ids = list(dict.fromkeys(value))
        found = set(Product.objects.filter(pk__in=ids, status=Product.Status.ACTIVE).values_list("pk", flat=True))
        if found != set(ids):
            raise serializers.ValidationError("Every linked product must be active in the LarkTribe catalogue.")
        return ids

    def create(self, validated_data):
        product_ids = validated_data.pop("product_ids", [])
        obj = super().create(validated_data)
        obj.products.set(product_ids)
        return obj

    def update(self, instance, validated_data):
        product_ids = validated_data.pop("product_ids", None)
        obj = super().update(instance, validated_data)
        if product_ids is not None:
            obj.products.set(product_ids)
        return obj


class RunwayCollectionAdminSerializer(serializers.ModelSerializer):
    cover_image_url = serializers.SerializerMethodField()
    look_count = serializers.SerializerMethodField()

    class Meta:
        from .models import RunwayCollection
        model = RunwayCollection
        fields = ("id", "category", "title", "slug", "subtitle", "description",
                  "cover_image", "cover_image_url", "sort_order", "is_published",
                  "publish_at", "unpublish_at", "look_count", "created_at", "updated_at")
        read_only_fields = ("id", "cover_image_url", "look_count", "created_at", "updated_at")
        extra_kwargs = {"slug": {"required": False, "allow_blank": True}}

    def get_look_count(self, obj):
        return obj.looks.count()

    def create(self, validated_data):
        # The admin form allows an empty slug. Never persist "" into a unique
        # column: the second collection would otherwise fail with IntegrityError/500.
        requested_slug = (validated_data.get("slug") or "").strip()
        base = slugify(requested_slug or validated_data.get("title", ""))[:180] or "runway"
        candidate = base
        suffix = 2
        from .models import RunwayCollection
        while RunwayCollection.objects.filter(slug=candidate).exists():
            tail = f"-{suffix}"
            candidate = f"{base[:180-len(tail)]}{tail}"
            suffix += 1
        validated_data["slug"] = candidate
        return super().create(validated_data)

    def update(self, instance, validated_data):
        # An empty optional slug on edit means keep the existing URL.
        if not (validated_data.get("slug") or "").strip():
            validated_data.pop("slug", None)
        return super().update(instance, validated_data)

    def get_cover_image_url(self, obj):
        request = self.context.get("request")
        if not obj.cover_image:
            return ""
        url = obj.cover_image.url
        return request.build_absolute_uri(url) if request else url


class RunwayLookPublicSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    products = serializers.SerializerMethodField()

    class Meta:
        from .models import RunwayLook
        model = RunwayLook
        fields = ("id", "title", "image_url", "alt_text", "sort_order", "products", "pin_positions")

    def get_image_url(self, obj):
        request = self.context.get("request")
        if not obj.image:
            return ""
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    def get_products(self, obj):
        from catalog.models import Product
        from catalog.serializers import ProductListSerializer
        products = obj.products.filter(status=Product.Status.ACTIVE).select_related(
            "vendor", "category", "category__department", "brand"
        ).prefetch_related("images", "variants")
        return ProductListSerializer(products, many=True, context=self.context).data


class RunwayCollectionPublicSerializer(serializers.ModelSerializer):
    cover_image_url = serializers.SerializerMethodField()
    looks = RunwayLookPublicSerializer(many=True, read_only=True)
    products = serializers.SerializerMethodField()

    class Meta:
        from .models import RunwayCollection
        model = RunwayCollection
        fields = ("id", "category", "title", "slug", "subtitle", "description",
                  "cover_image_url", "sort_order", "looks", "products")

    def get_cover_image_url(self, obj):
        request = self.context.get("request")
        if not obj.cover_image:
            return ""
        url = obj.cover_image.url
        return request.build_absolute_uri(url) if request else url

    def get_products(self, obj):
        from catalog.models import Product
        from catalog.serializers import ProductListSerializer
        products = Product.objects.filter(
            runway_collection=obj,
            status=Product.Status.ACTIVE,
        ).select_related(
            "vendor", "category", "category__department", "brand"
        ).prefetch_related(
            "images", "variants", "age_groups", "ar_assets"
        ).order_by("runway_order", "created_at", "id")
        return ProductListSerializer(products, many=True, context=self.context).data
