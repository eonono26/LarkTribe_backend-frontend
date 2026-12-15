from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):
    dependencies = [("catalog", "0025_remove_product_3d_assets")]

    operations = [
        migrations.AddField(
            model_name="productimage",
            name="updated_at",
            field=models.DateTimeField(default=django.utils.timezone.now, editable=False),
        ),
    ]
