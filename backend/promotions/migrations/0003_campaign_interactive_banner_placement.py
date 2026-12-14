from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("promotions", "0002_campaign_background_color_campaign_cta_label_and_more"),
    ]

    operations = [
        migrations.AlterField(
            model_name="campaign",
            name="placement",
            field=models.CharField(
                choices=[
                    ("homepage_banner", "Homepage banner"),
                    ("category_banner", "Category banner"),
                    ("interactive_banner", "Interactive homepage banner"),
                    ("email", "Email blast"),
                    ("push", "Push notification"),
                ],
                default="homepage_banner",
                max_length=20,
            ),
        ),
    ]
