from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("catalog", "0019_productimage_view_is_primary"),
    ]

    operations = [
        migrations.AddField(
            model_name="product",
            name="model_glb_url",
            field=models.URLField(blank=True, default="", max_length=1000,
                                  help_text="Public URL of the generated GLB model."),
        ),
        migrations.AddField(
            model_name="product",
            name="model_usdz_url",
            field=models.URLField(blank=True, default="", max_length=1000,
                                  help_text="Public URL of the generated USDZ model (iOS AR)."),
        ),
    ]
