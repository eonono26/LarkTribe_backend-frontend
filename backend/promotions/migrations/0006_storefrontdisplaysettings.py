from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("promotions", "0005_newslettersubscriber"),
    ]

    operations = [
        migrations.CreateModel(
            name="StorefrontDisplaySettings",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("homepage_hero_enabled", models.BooleanField(default=True)),
                ("homepage_3d_enabled", models.BooleanField(default=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name": "storefront display settings",
                "verbose_name_plural": "storefront display settings",
            },
        ),
    ]
