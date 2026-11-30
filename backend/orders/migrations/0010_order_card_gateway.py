from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("orders", "0009_order_whatsapp_updates_opt_in")]
    operations = [
        migrations.AddField(
            model_name="order",
            name="card_provider",
            field=models.CharField(blank=True, max_length=16),
        ),
        migrations.AddField(
            model_name="order",
            name="card_reference",
            field=models.CharField(blank=True, max_length=80),
        ),
    ]
