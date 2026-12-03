from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("fashion_studio", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="arscene",
            name="model_usdz_url",
            field=models.URLField(blank=True, max_length=1000),
        ),
    ]
