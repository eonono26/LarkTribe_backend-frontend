from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("orders", "0010_order_card_gateway")]
    operations = [
        migrations.AddField(
            model_name="order",
            name="card_redirect_url",
            field=models.URLField(blank=True, max_length=1000),
        ),
    ]
