import uuid
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="TryOnLook",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(blank=True, db_index=True, null=True)),
                ("session_key", models.CharField(blank=True, db_index=True, max_length=64)),
                ("product_id", models.PositiveBigIntegerField(db_index=True)),
                ("product_name", models.CharField(max_length=200)),
                ("product_slug", models.SlugField(max_length=220)),
                ("provider_prediction_id", models.CharField(max_length=120, unique=True)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("processing", "Processing"), ("done", "Done"), ("failed", "Failed")], default="pending", max_length=16)),
                ("error", models.TextField(blank=True)),
                ("color", models.CharField(blank=True, max_length=40)),
                ("result_url", models.URLField(blank=True, max_length=1000)),
                ("outfit", models.JSONField(blank=True, default=list)),
                ("is_saved", models.BooleanField(default=False)),
                ("is_shared", models.BooleanField(default=False)),
                ("share_token", models.UUIDField(default=uuid.uuid4, editable=False, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
