from django.contrib import admin
from .models import RunwayCollection, RunwayLook, WardrobeItem, OutfitBoard, OutfitTryOnJob, OutfitPlannerItem, CommunityLook, CommunityVote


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


@admin.register(WardrobeItem)
class WardrobeItemAdmin(admin.ModelAdmin):
    list_display = ("user_id", "product_id", "color", "created_at")
    search_fields = ("user_id", "product_id")


@admin.register(OutfitBoard)
class OutfitBoardAdmin(admin.ModelAdmin):
    list_display = ("name", "user_id", "is_public", "updated_at")
    list_filter = ("is_public",)
    search_fields = ("name", "user_id")


@admin.register(OutfitTryOnJob)
class OutfitTryOnJobAdmin(admin.ModelAdmin):
    list_display = ("id", "user_id", "status", "credits_used", "created_at")
    list_filter = ("status",)
    search_fields = ("provider_run_id", "user_id")


@admin.register(OutfitPlannerItem)
class OutfitPlannerItemAdmin(admin.ModelAdmin):
    list_display = ("user_id", "day", "product_id", "created_at")
    list_filter = ("day",)


@admin.register(CommunityLook)
class CommunityLookAdmin(admin.ModelAdmin):
    list_display = ("name", "user_id", "occasion", "is_public", "created_at")
    list_filter = ("is_public", "occasion")


@admin.register(CommunityVote)
class CommunityVoteAdmin(admin.ModelAdmin):
    list_display = ("look", "user_id", "created_at")
