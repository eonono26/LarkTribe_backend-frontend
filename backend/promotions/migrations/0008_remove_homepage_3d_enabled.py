from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("promotions", "0007_disable_3d_experiences_by_default")]
    operations = [migrations.RemoveField(model_name="storefrontdisplaysettings", name="homepage_3d_enabled")]
