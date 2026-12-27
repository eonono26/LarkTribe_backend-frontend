from django.db import migrations, models
import django.db.models.deletion
import django.core.validators


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0027_alter_product_vendor"),
    ]

    operations = [
        migrations.CreateModel(
            name="ProductVideo",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("video", models.FileField(upload_to="products/videos/", validators=[django.core.validators.FileExtensionValidator(["mp4", "webm", "mov"])])),
                ("caption", models.CharField(blank=True, max_length=200)),
                ("order", models.PositiveIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="videos", to="catalog.product")),
            ],
            options={"ordering": ["order", "id"]},
        ),
    ]
}
