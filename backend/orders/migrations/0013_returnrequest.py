from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("orders", "0012_order_cart"),
    ]

    operations = [
        migrations.CreateModel(
            name="ReturnRequest",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("contact_email", models.EmailField(max_length=254)),
                ("reason", models.CharField(choices=[("wrong_item", "Wrong item"), ("damaged", "Damaged or defective"), ("size_fit", "Size or fit"), ("not_as_expected", "Not as expected"), ("other", "Other")], max_length=24)),
                ("details", models.TextField(blank=True, max_length=2000)),
                ("quantity", models.PositiveIntegerField(default=1)),
                ("resolution", models.CharField(choices=[("refund", "Refund"), ("exchange", "Exchange")], default="refund", max_length=12)),
                ("status", models.CharField(choices=[("requested", "Requested"), ("approved", "Approved"), ("rejected", "Rejected"), ("item_received", "Item received"), ("refunded", "Refunded"), ("exchanged", "Exchanged"), ("closed", "Closed")], default="requested", max_length=20)),
                ("admin_note", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("order", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="return_requests", to="orders.order")),
                ("order_item", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="return_requests", to="orders.orderitem")),
                ("user", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="return_requests", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
