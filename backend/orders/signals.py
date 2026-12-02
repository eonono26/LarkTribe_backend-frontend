from django.db import transaction
from django.db.models.signals import pre_save, post_save
from django.dispatch import receiver
from .models import Order


@receiver(pre_save, sender=Order)
def notify_on_status_change(sender, instance, **kwargs):
    """Record the previous state and notify signed-in customers in-app."""
    if not instance.pk:
        instance._previous_status = None
        return
    previous = Order.objects.filter(pk=instance.pk).values("status").first()
    instance._previous_status = previous["status"] if previous else None
    if not instance.user_id or not previous or previous["status"] == instance.status:
        return
    from notifications.utils import notify
    from notifications.models import Notification
    notify(
        instance.user,
        title=f"Order {instance.order_number} is now {instance.get_status_display()}",
        body="Tap to view full order tracking details.",
        category=Notification.Category.ORDER,
        channel=Notification.Channel.IN_APP,
        link=f"/orders/{instance.order_number}",
    )


@receiver(post_save, sender=Order)
def send_whatsapp_order_update(sender, instance, created, **kwargs):
    """Send transactional updates only after a confirmed/fulfillable order exists."""
    previous_status = getattr(instance, "_previous_status", None)
    if instance.status == Order.Status.PENDING_PAYMENT:
        return
    if not created and previous_status == instance.status:
        return
    from .whatsapp import send_order_update
    order_id = instance.pk
    transaction.on_commit(lambda: send_order_update(order_id))


@receiver(post_save, sender=Order)
def create_delivery_for_new_order(sender, instance, created, **kwargs):
    """Only paid/confirmed orders enter dispatch; unpaid checkouts stay out of fulfilment."""
    previous_status = getattr(instance, "_previous_status", None)
    became_fulfillable = (
        not created
        and previous_status == Order.Status.PENDING_PAYMENT
        and instance.status in (Order.Status.PAID, Order.Status.PROCESSING)
    )
    if instance.status == Order.Status.PENDING_PAYMENT:
        return
    if not created and not became_fulfillable:
        return

    from delivery.models import Delivery
    delivery, was_created = Delivery.objects.get_or_create(
        order=instance,
        defaults={
            "dropoff_label": ", ".join(
                part for part in (instance.shipping_address, instance.shipping_city) if part
            ),
            "dropoff_lat": instance.shipping_lat,
            "dropoff_lng": instance.shipping_lng,
        },
    )
    if was_created:
        delivery.log(
            Delivery.Status.UNASSIGNED,
            note="Payment confirmed; order is ready for dispatch.",
        )


@receiver(post_save, sender=Order)
def clear_cart_after_order_confirmation(sender, instance, created, **kwargs):
    """Keep cart lines during payment; clear them only once the order is confirmed."""
    previous_status = getattr(instance, "_previous_status", None)
    confirmed_now = (
        created and instance.status == Order.Status.PROCESSING
    ) or (
        not created
        and previous_status == Order.Status.PENDING_PAYMENT
        and instance.status in (Order.Status.PAID, Order.Status.PROCESSING)
    )
    if not confirmed_now or not instance.cart_id:
        return
    from cart.models import CartItem
    CartItem.objects.filter(cart_id=instance.cart_id).delete()
