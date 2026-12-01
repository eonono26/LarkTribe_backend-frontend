from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0021_product_storefront_indexes"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Product3DAsset",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("color", models.CharField(blank=True, default="", max_length=40)),
                ("provider", models.CharField(default="meshy", max_length=30)),
                ("provider_task_id", models.CharField(blank=True, default="", max_length=120)),
                ("status", models.CharField(choices=[("queued", "Queued"), ("processing", "Processing"), ("succeeded", "Succeeded"), ("failed", "Failed")], db_index=True, default="queued", max_length=20)),
                ("progress", models.PositiveSmallIntegerField(default=0)),
                ("model_glb_url", models.URLField(blank=True, default="", max_length=1000)),
                ("model_usdz_url", models.URLField(blank=True, default="", max_length=1000)),
                ("poster_url", models.URLField(blank=True, default="", max_length=1000)),
                ("error_message", models.TextField(blank=True, default="")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="requested_product_3d_assets", to=settings.AUTH_USER_MODEL)),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="ar_assets", to="catalog.product")),
            ],
            options={"ordering": ["color", "-updated_at"]},
        ),
        migrations.AddConstraint(
            model_name="product3dasset",
            constraint=models.UniqueConstraint(fields=("product", "color"), name="unique_product_3d_asset_color"),
        ),
        migrations.AddConstraint(
            model_name="product3dasset",
            constraint=models.UniqueConstraint(condition=~models.Q(provider_task_id=""), fields=("provider_task_id",), name="unique_product_3d_provider_task"),
        ),
    ]
