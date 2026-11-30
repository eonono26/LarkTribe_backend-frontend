from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("orders", "0008_mpesatransaction")]
    operations = [
        migrations.AddField(
            model_name="order",
            name="whatsapp_updates_opt_in",
            field=models.BooleanField(default=False),
        ),
    ]
