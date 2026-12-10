from django.db import migrations, models


def disable_existing_3d_experiences(apps, schema_editor):
    settings_model = apps.get_model("promotions", "StorefrontDisplaySettings")
    settings_model.objects.all().update(homepage_3d_enabled=False)


class Migration(migrations.Migration):

    dependencies = [
        ("promotions", "0006_storefrontdisplaysettings"),
    ]

    operations = [
        migrations.AlterField(
            model_name="storefrontdisplaysettings",
            name="homepage_3d_enabled",
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(disable_existing_3d_experiences, migrations.RunPython.noop),
    ]
