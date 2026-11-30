from django.db import migrations, models


class Migration(migrations.Migration):
    """Composite indexes for the storefront product list / category pages."""

    dependencies = [
        ("catalog", "0020_product_3d_assets"),
    ]

    operations = [
        migrations.AddIndex(
            model_name="product",
            index=models.Index(fields=["status", "-updated_at"], name="product_status_updated_idx"),
        ),
        migrations.AddIndex(
            model_name="product",
            index=models.Index(fields=["status", "-created_at"], name="product_status_created_idx"),
        ),
        migrations.AddIndex(
            model_name="product",
            index=models.Index(fields=["status", "price"], name="product_status_price_idx"),
        ),
        migrations.AddIndex(
            model_name="product",
            index=models.Index(fields=["status", "is_featured"], name="product_status_featured_idx"),
        ),
        migrations.AddIndex(
            model_name="product",
            index=models.Index(fields=["brand", "status"], name="product_brand_status_idx"),
        ),
        migrations.AddIndex(
            model_name="product",
            index=models.Index(fields=["vendor", "status"], name="product_vendor_status_idx"),
        ),
    ]
