from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("tryon", "0003_avatar_created_at")]
    operations = [migrations.DeleteModel(name="TryOnLook")]
