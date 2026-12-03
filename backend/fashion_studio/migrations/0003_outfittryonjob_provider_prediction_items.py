from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("fashion_studio", "0002_arscene_model_usdz_url")]

    operations = [
        migrations.AddField(
            model_name="outfittryonjob",
            name="provider_prediction_items",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
