from django.contrib import admin
from .models import ARScene, OutfitBoard, WardrobeItem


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
