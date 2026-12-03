# Generated for LarkTribe Fashion Studio; uses scalar IDs to avoid coupling to legacy tables.
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="WardrobeItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("product_id", models.PositiveBigIntegerField(db_index=True)),
                ("color", models.CharField(blank=True, max_length=60)),
                ("note", models.CharField(blank=True, max_length=240)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.AddConstraint(
            model_name="wardrobeitem",
            constraint=models.UniqueConstraint(fields=("user_id", "product_id", "color"), name="fashion_wardrobe_unique_item"),
        ),
        migrations.CreateModel(
            name="OutfitBoard",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("name", models.CharField(max_length=120)),
                ("description", models.CharField(blank=True, max_length=500)),
                ("product_ids", models.JSONField(blank=True, default=list)),
                ("is_public", models.BooleanField(default=False)),
                ("share_token", models.UUIDField(blank=True, null=True, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["-updated_at"]},
        ),
        migrations.CreateModel(
            name="ARScene",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=140)),
                ("slug", models.SlugField(max_length=160, unique=True)),
                ("description", models.CharField(blank=True, max_length=500)),
                ("product_id", models.PositiveBigIntegerField(blank=True, db_index=True, null=True)),
                ("marker_code", models.CharField(blank=True, db_index=True, max_length=100)),
                ("model_url", models.URLField(blank=True, max_length=1000)),
                ("video_url", models.URLField(blank=True, max_length=1000)),
                ("poster_url", models.URLField(blank=True, max_length=1000)),
                ("cta_label", models.CharField(default="Shop this look", max_length=60)),
                ("active", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),

        migrations.CreateModel(
            name="OutfitTryOnJob",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("provider_run_id", models.CharField(max_length=120, unique=True)),
                ("product_ids", models.JSONField(default=list)),
                ("product_names", models.JSONField(default=list)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("processing", "Processing"), ("done", "Done"), ("failed", "Failed")], default="pending", max_length=16)),
                ("result_urls", models.JSONField(blank=True, default=list)),
                ("error", models.TextField(blank=True)),
                ("credits_used", models.PositiveIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
