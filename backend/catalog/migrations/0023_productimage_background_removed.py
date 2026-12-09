from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [("catalog", "0022_product3dasset")]
    operations = [migrations.AddField(model_name="productimage", name="background_removed", field=models.BooleanField(default=False, db_index=True, editable=False))]
