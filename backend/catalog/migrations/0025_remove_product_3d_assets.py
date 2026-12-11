from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("catalog", "0024_product_runway_collection")]
    operations = [
        migrations.DeleteModel(name="Product3DAsset"),
        migrations.RemoveField(model_name="product", name="model_glb_url"),
        migrations.RemoveField(model_name="product", name="model_usdz_url"),
    ]
