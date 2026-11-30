from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tryon", "0002_avatar_stage")]
    operations = [
        migrations.AddField(
            model_name="tryonlook",
            name="avatar_created_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
