from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tryon", "0001_initial")]
    operations = [
        migrations.AddField(
            model_name="tryonlook",
            name="stage",
            field=models.CharField(default="tryon", max_length=16),
        ),
        migrations.AddField(
            model_name="tryonlook",
            name="avatar_url",
            field=models.URLField(blank=True, max_length=1000),
        ),
    ]
