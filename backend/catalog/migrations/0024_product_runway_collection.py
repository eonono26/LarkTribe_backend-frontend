from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0023_productimage_background_removed"),
        ("fashion_studio", "0005_runway_audience_categories"),
    ]

    operations = [
        migrations.AddField(
            model_name="product",
            name="runway_collection",
            field=models.ForeignKey(
                blank=True,
                help_text="Optional published runway collection this product should appear in.",
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="catalogue_products",
                to="fashion_studio.runwaycollection",
            ),
        ),
        migrations.AddField(
            model_name="product",
            name="runway_order",
            field=models.PositiveIntegerField(
                default=0,
                help_text="Display order inside its runway collection.",
            ),
        ),
    ]
