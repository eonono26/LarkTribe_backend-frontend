from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("fashion_studio", "0005_runway_audience_categories")]
    operations = [
        migrations.DeleteModel(name="OutfitTryOnJob"),
        migrations.DeleteModel(name="ARScene"),
        migrations.DeleteModel(name="OutfitBoard"),
        migrations.DeleteModel(name="WardrobeItem"),
    ]
