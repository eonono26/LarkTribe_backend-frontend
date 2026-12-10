from django.contrib import admin
from .models import Campaign, ShowcaseVideo, CouponClaim


@admin.register(CouponClaim)
class CouponClaimAdmin(admin.ModelAdmin):
    list_display = ["user", "coupon", "claimed_at", "used_at"]
    list_filter = ["claimed_at"]


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ["title", "placement", "style", "active", "is_ai_generated", "starts_at", "ends_at"]
    list_filter = ["placement", "style", "active", "is_ai_generated"]


@admin.register(ShowcaseVideo)
class ShowcaseVideoAdmin(admin.ModelAdmin):
    list_display = ["title", "product", "department", "order", "active", "created_at"]
    list_filter = ["active"]
    ordering = ["order", "-created_at"]


from .models import NewsletterSubscriber  # noqa: E402


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    list_display = ("email", "source", "is_active", "created_at")
    search_fields = ("email",)


from .models import StorefrontDisplaySettings  # noqa: E402

@admin.register(StorefrontDisplaySettings)
class StorefrontDisplaySettingsAdmin(admin.ModelAdmin):
    list_display = ("homepage_hero_enabled", "homepage_3d_enabled", "updated_at")

    def has_add_permission(self, request):
        return not StorefrontDisplaySettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
