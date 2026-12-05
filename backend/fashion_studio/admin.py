from django.contrib import admin
from .models import ARScene, OutfitBoard, WardrobeItem, RunwayCollection, RunwayLook


@admin.register(ARScene)
class ARSceneAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "product_id", "marker_code", "active", "created_at")
    list_filter = ("active",)
    search_fields = ("title", "slug", "marker_code")


@admin.register(OutfitBoard)
class OutfitBoardAdmin(admin.ModelAdmin):
    list_display = ("name", "user_id", "is_public", "updated_at")
    search_fields = ("name", "user_id")


@admin.register(WardrobeItem)
class WardrobeItemAdmin(admin.ModelAdmin):
    list_display = ("user_id", "product_id", "color", "created_at")
    search_fields = ("user_id", "product_id")


@admin.register(RunwayCollection)
class RunwayCollectionAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "is_published", "sort_order", "publish_at", "unpublish_at")
    list_filter = ("category", "is_published")
    search_fields = ("title", "slug")
    prepopulated_fields = {"slug": ("title",)}


@admin.register(RunwayLook)
class RunwayLookAdmin(admin.ModelAdmin):
    list_display = ("title", "collection", "sort_order")
    list_filter = ("collection__category", "collection")
    search_fields = ("title", "collection__title")
    filter_horizontal = ("products",)
