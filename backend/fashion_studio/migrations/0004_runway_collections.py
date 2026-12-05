from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0022_product3dasset"),
        ("fashion_studio", "0003_outfittryonjob_provider_prediction_items"),
    ]

    operations = [
        migrations.CreateModel(
            name="RunwayCollection",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("category", models.CharField(choices=[("babies", "Babies"), ("kids", "Kids"), ("women", "Women"), ("men", "Men")], db_index=True, max_length=12)),
                ("title", models.CharField(max_length=160)),
                ("slug", models.SlugField(max_length=180, unique=True)),
                ("subtitle", models.CharField(blank=True, max_length=240)),
                ("description", models.TextField(blank=True)),
                ("cover_image", models.ImageField(blank=True, upload_to="runway/covers/")),
                ("sort_order", models.PositiveIntegerField(db_index=True, default=0)),
                ("is_published", models.BooleanField(db_index=True, default=False)),
                ("publish_at", models.DateTimeField(blank=True, null=True)),
                ("unpublish_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["category", "sort_order", "-updated_at"]},
        ),
        migrations.AddIndex(
            model_name="runwaycollection",
            index=models.Index(fields=["category", "is_published", "sort_order"], name="runway_collection_public_idx"),
        ),
        migrations.CreateModel(
            name="RunwayLook",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(blank=True, max_length=120)),
                ("image", models.ImageField(upload_to="runway/looks/")),
                ("alt_text", models.CharField(blank=True, max_length=200)),
                ("sort_order", models.PositiveIntegerField(default=0)),
                ("pin_positions", models.JSONField(blank=True, default=list)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("collection", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="looks", to="fashion_studio.runwaycollection")),
                ("products", models.ManyToManyField(blank=True, related_name="runway_looks", to="catalog.product")),
            ],
            options={"ordering": ["sort_order", "id"]},
        ),
    ]
