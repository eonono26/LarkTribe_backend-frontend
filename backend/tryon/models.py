import uuid
from django.db import models


class TryOnLook(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        DONE = "done", "Done"
        FAILED = "failed", "Failed"

    # IDs are stored as scalar values to keep this integration migration-independent.
    user_id = models.PositiveBigIntegerField(null=True, blank=True, db_index=True)
    session_key = models.CharField(max_length=64, blank=True, db_index=True)
    product_id = models.PositiveBigIntegerField(db_index=True)
    product_name = models.CharField(max_length=200)
    product_slug = models.SlugField(max_length=220)
    provider_prediction_id = models.CharField(max_length=120, unique=True)
    stage = models.CharField(max_length=16, default="tryon")
    avatar_url = models.URLField(max_length=1000, blank=True)
    avatar_created_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    error = models.TextField(blank=True)
    color = models.CharField(max_length=40, blank=True)
    result_url = models.URLField(max_length=1000, blank=True)
    outfit = models.JSONField(default=list, blank=True)
    is_saved = models.BooleanField(default=False)
    is_shared = models.BooleanField(default=False)
    share_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
