from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("fashion_studio", "0004_runway_collections"),
    ]

    operations = [
        migrations.AlterField(
            model_name="runwaycollection",
            name="category",
            field=models.CharField(
                choices=[
                    ("baby_boy", "Baby Boy"),
                    ("baby_girl", "Baby Girl"),
                    ("kids_boys", "Kids Boys"),
                    ("kids_girls", "Kids Girls"),
                    ("women", "Women"),
                    ("men", "Men"),
                ],
                db_index=True,
                max_length=12,
            ),
        ),
    ]
