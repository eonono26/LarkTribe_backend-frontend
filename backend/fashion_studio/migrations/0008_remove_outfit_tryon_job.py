from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("fashion_studio", "0007_fashion_studio_experiences")]

    operations = [
        migrations.DeleteModel(name="OutfitTryOnJob"),
    ]
