from django.conf import settings
from django.db import models
from catalog.models import Product
from vendors.models import Vendor


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Pending Payment"
        PAID = "paid", "Paid"
        PROCESSING = "processing", "Processing"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"
        REFUNDED = "refunded", "Refunded"

    class PaymentMethod(models.TextChoices):
        CARD = "card", "Card"
        MPESA = "mpesa", "M-Pesa"
        COD = "cod", "Cash on Delivery"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders")
    cart = models.ForeignKey("cart.Cart", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders")
    guest_email = models.EmailField(null=True, blank=True)  # supports guest checkout
    order_number = models.CharField(max_length=32, unique=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_PAYMENT)
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    member_discount_total = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="5% member discount applied because the order was placed while signed in, on top of any coupon."
    )
    total = models.DecimalField(max_digits=10, decimal_places=2)
    shipping_name = models.CharField(max_length=150)
    shipping_phone = models.CharField(max_length=20)
    whatsapp_updates_opt_in = models.BooleanField(default=False)
    card_provider = models.CharField(max_length=16, blank=True)
    card_reference = models.CharField(max_length=80, blank=True)
    card_redirect_url = models.URLField(max_length=1000, blank=True)
    shipping_address = models.TextField()
    shipping_city = models.CharField(max_length=100)
    shipping_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True, help_text="Dropoff coordinate captured from the delivery location picker at checkout.")
    shipping_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    coupon_code = models.CharField(max_length=32, blank=True)
    mpesa_receipt = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.order_number


class OrderItem(models.Model):
    class FulfillmentStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name="order_items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    variant = models.ForeignKey(
        "catalog.ProductVariant",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )
    # Snapshot of the chosen size/color at purchase time, e.g. "Black / M" —
    # kept even if the variant is later edited or deleted.
    variant_label = models.CharField(max_length=100, blank=True)
    product_name = models.CharField(max_length=200)  # snapshot at purchase time
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()
    fulfillment_status = models.CharField(max_length=20, choices=FulfillmentStatus.choices, default=FulfillmentStatus.PENDING)

    @property
    def subtotal(self):
        return self.unit_price * self.quantity


class MpesaTransaction(models.Model):
    """One STK Push attempt. An order can have several (retry after a cancelled/failed prompt)."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled by customer"
        REVIEW = "review", "Needs manual review"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="mpesa_transactions")
    phone = models.CharField(max_length=15)
    amount = models.PositiveIntegerField()
    merchant_request_id = models.CharField(max_length=64, blank=True)
    checkout_request_id = models.CharField(max_length=64, unique=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    result_code = models.IntegerField(null=True, blank=True)
    result_desc = models.CharField(max_length=255, blank=True)
    receipt = models.CharField(max_length=64, blank=True)
    raw_callback = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.order_number} {self.status} {self.receipt}".strip()


class Coupon(models.Model):
    code = models.CharField(max_length=32, unique=True)
    percent_off = models.PositiveIntegerField(null=True, blank=True)
    amount_off = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    active = models.BooleanField(default=True)
    valid_until = models.DateTimeField(null=True, blank=True)
    is_public = models.BooleanField(default=True, help_text="Shown in the customer 'My Coupons' wallet for saving.")

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return self.code


class ReturnRequest(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        ITEM_RECEIVED = "item_received", "Item received"
        REFUNDED = "refunded", "Refunded"
        EXCHANGED = "exchanged", "Exchanged"
        CLOSED = "closed", "Closed"

    class Reason(models.TextChoices):
        WRONG_ITEM = "wrong_item", "Wrong item"
        DAMAGED = "damaged", "Damaged or defective"
        SIZE_FIT = "size_fit", "Size or fit"
        NOT_AS_EXPECTED = "not_as_expected", "Not as expected"
        OTHER = "other", "Other"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="return_requests")
    order_item = models.ForeignKey(OrderItem, on_delete=models.PROTECT, related_name="return_requests")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="return_requests")
    contact_email = models.EmailField()
    reason = models.CharField(max_length=24, choices=Reason.choices)
    details = models.TextField(blank=True, max_length=2000)
    quantity = models.PositiveIntegerField(default=1)
    resolution = models.CharField(max_length=12, choices=[("refund", "Refund"), ("exchange", "Exchange")], default="refund")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUESTED)
    admin_note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Return {self.order.order_number} / item {self.order_item_id}"
