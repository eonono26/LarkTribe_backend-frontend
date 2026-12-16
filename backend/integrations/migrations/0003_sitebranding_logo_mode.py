from django.db import migrations, models


def preserve_existing_logo_choice(apps, schema_editor):
    SiteBranding = apps.get_model("integrations", "SiteBranding")
    SiteBranding.objects.exclude(logo="").update(logo_mode="image")


class Migration(migrations.Migration):
    dependencies = [("integrations", "0002_paymentsettings")]

    operations = [
        migrations.AddField(
            model_name="sitebranding",
            name="logo_mode",
            field=models.CharField(
                choices=[("text", "Text"), ("image", "Image")],
                default="text",
                max_length=8,
            ),
        ),
        migrations.RunPython(preserve_existing_logo_choice, migrations.RunPython.noop),
    ]
