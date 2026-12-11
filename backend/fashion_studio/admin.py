from django.contrib import admin
from .models import RunwayCollection, RunwayLook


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
