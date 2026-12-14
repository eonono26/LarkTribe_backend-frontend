from django.db import models
from django.utils.text import slugify


class RunwayCollection(models.Model):
    """Admin-managed customer-facing runway collection, independent of product 3D assets."""
    class Category(models.TextChoices):
        BABY_BOY = "baby_boy", "Baby Boy"
        BABY_GIRL = "baby_girl", "Baby Girl"
        KIDS_BOYS = "kids_boys", "Kids Boys"
        KIDS_GIRLS = "kids_girls", "Kids Girls"
        WOMEN = "women", "Women"
        MEN = "men", "Men"

    category = models.CharField(max_length=12, choices=Category.choices, db_index=True)
    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    subtitle = models.CharField(max_length=240, blank=True)
    description = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to="runway/covers/", blank=True)
    sort_order = models.PositiveIntegerField(default=0, db_index=True)
    is_published = models.BooleanField(default=False, db_index=True)
    publish_at = models.DateTimeField(null=True, blank=True)
    unpublish_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "sort_order", "-updated_at"]
        indexes = [models.Index(fields=["category", "is_published", "sort_order"], name="runway_collection_public_idx")]

    def __str__(self):
        return f"{self.get_category_display()} — {self.title}"


class RunwayLook(models.Model):
    """One ordered model photograph and its catalogue-linked shoppable pieces."""
    collection = models.ForeignKey(RunwayCollection, on_delete=models.CASCADE, related_name="looks")
    title = models.CharField(max_length=120, blank=True)
    image = models.ImageField(upload_to="runway/looks/")
    alt_text = models.CharField(max_length=200, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    products = models.ManyToManyField("catalog.Product", blank=True, related_name="runway_looks")
    # Optional normalized image coordinates, e.g. [{"product_id": 12, "x": 48, "y": 32}]
    pin_positions = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return self.title or f"{self.collection.title} — Look {self.pk or 'new'}"


class WardrobeItem(models.Model):
    """A customer's saved catalogue item in their digital wardrobe."""
    user_id = models.PositiveBigIntegerField(db_index=True)
    product_id = models.PositiveBigIntegerField(db_index=True)
    color = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=240, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user_id", "product_id", "color"], name="fashion_wardrobe_unique_item")]


class OutfitBoard(models.Model):
    """A saved mix-and-match look, composed from active catalogue products."""
    user_id = models.PositiveBigIntegerField(db_index=True)
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=500, blank=True)
    product_ids = models.JSONField(blank=True, default=list)
    is_public = models.BooleanField(default=False)
    share_token = models.UUIDField(blank=True, null=True, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]


class OutfitTryOnJob(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        DONE = "done", "Done"
        FAILED = "failed", "Failed"

    user_id = models.PositiveBigIntegerField(db_index=True)
    provider_run_id = models.CharField(max_length=120, unique=True)
    product_ids = models.JSONField(default=list)
    product_names = models.JSONField(default=list)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    result_urls = models.JSONField(blank=True, default=list)
    error = models.TextField(blank=True)
    credits_used = models.PositiveIntegerField(default=0)
    provider_prediction_items = models.JSONField(blank=True, default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class OutfitPlannerItem(models.Model):
    class Day(models.TextChoices):
        MONDAY = "Monday", "Monday"
        TUESDAY = "Tuesday", "Tuesday"
        WEDNESDAY = "Wednesday", "Wednesday"
        THURSDAY = "Thursday", "Thursday"
        FRIDAY = "Friday", "Friday"
        SATURDAY = "Saturday", "Saturday"
        SUNDAY = "Sunday", "Sunday"

    user_id = models.PositiveBigIntegerField(db_index=True)
    product_id = models.PositiveBigIntegerField(db_index=True)
    day = models.CharField(max_length=12, choices=Day.choices)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["day", "-created_at"]
        constraints = [models.UniqueConstraint(fields=["user_id", "product_id", "day"], name="fashion_planner_unique_piece_day")]


class CommunityLook(models.Model):
    user_id = models.PositiveBigIntegerField(db_index=True)
    name = models.CharField(max_length=120)
    occasion = models.CharField(max_length=80, blank=True)
    product_ids = models.JSONField(default=list)
    is_public = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class CommunityVote(models.Model):
    look = models.ForeignKey(CommunityLook, on_delete=models.CASCADE, related_name="votes")
    user_id = models.PositiveBigIntegerField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["look", "user_id"], name="fashion_community_unique_vote")]
