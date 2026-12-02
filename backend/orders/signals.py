from django.db import transaction
from django.db.models.signals import pre_save, post_save
from django.dispatch import receiver
from .models import Order

import logging

logger = logging.getLogger(__name__)


def _safe_side_effect(label, callback, order_id):
    try:
        callback(order_id)
    except Exception:
        logger.exception("Order %s: post-confirmation action failed (%s)", order_id, label)


def _notify_order_status(order_id):
    order = Order.objects.select_related("user").get(pk=order_id)
    if not order.user_id:
        return
    from notifications.utils import notify
    from notifications.models import Notification
    notify(
        order.user,
        title=f"Order {order.order_number} is now {order.get_status_display()}",
        body="Tap to view full order tracking details.",
        category=Notification.Category.ORDER,
        channel=Notification.Channel.IN_APP,
        link=f"/orders/{order.order_number}",
    )


def _send_whatsapp_update(order_id):
    from .whatsapp import send_order_update
    send_order_update(order_id)


def _create_delivery(order_id):
    order = Order.objects.get(pk=order_id)
    from delivery.models import Delivery
    delivery, was_created = Delivery.objects.get_or_create(
        order=order,
        defaults={
            "dropoff_label": ", ".join(
                part for part in (order.shipping_address, order.shipping_city) if part
            ),
            "dropoff_lat": order.shipping_lat,
            "dropoff_lng": order.shipping_lng,
        },
    )
    if was_created:
        delivery.log(
            Delivery.Status.UNASSIGNED,
            note="Payment confirmed; order is ready for dispatch.",
        )


def _clear_confirmed_cart(order_id):
    order = Order.objects.only("cart_id").get(pk=order_id)
    if not order.cart_id:
        return
    from cart.models import CartItem
    CartItem.objects.filter(cart_id=order.cart_id).delete()


@receiver(pre_save, sender=Order)
def record_previous_order_status(sender, instance, **kwargs):
    if not instance.pk:
        instance._previous_status = None
        return
    previous = Order.objects.filter(pk=instance.pk).values("status").first()
    instance._previous_status = previous["status"] if previous else None


@receiver(post_save, sender=Order)
def order_status_side_effects(sender, instance, created, **kwargs):
    previous_status = getattr(instance, "_previous_status", None)
    order_id = instance.pk

    status_changed = not created and previous_status != instance.status
    became_fulfillable = (
        created and instance.status == Order.Status.PROCESSING
    ) or (
        status_changed
        and previous_status == Order.Status.PENDING_PAYMENT
        and instance.status in (Order.Status.PAID, Order.Status.PROCESSING)
    )

    if status_changed and instance.status != Order.Status.PENDING_PAYMENT and instance.user_id:
        transaction.on_commit(
            lambda oid=order_id: _safe_side_effect("in-app notification", _notify_order_status, oid)
        )

    if instance.status != Order.Status.PENDING_PAYMENT and (created or status_changed):
        transaction.on_commit(
            lambda oid=order_id: _safe_side_effect("WhatsApp update", _send_whatsapp_update, oid)
        )

    if became_fulfillable:
        transaction.on_commit(
            lambda oid=order_id: _safe_side_effect("delivery creation", _create_delivery, oid)
        )
        transaction.on_commit(
            lambda oid=order_id: _safe_side_effect("cart clearing", _clear_confirmed_cart, oid)
        )
