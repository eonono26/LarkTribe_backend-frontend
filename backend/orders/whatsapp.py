import logging
import re

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def _recipient(phone):
    digits = re.sub(r"\\D", "", str(phone or ""))
    if len(digits) == 10 and digits.startswith("0"):
        return "254" + digits[1:]
    if len(digits) == 9 and digits[0] in ("1", "7"):
        return "254" + digits
    return digits


def send_order_update(order_id):
    """Send an approved WhatsApp template only when the customer opted in."""
    if not (
        settings.WHATSAPP_CLOUD_API_TOKEN
        and settings.WHATSAPP_PHONE_NUMBER_ID
        and settings.WHATSAPP_ORDER_TEMPLATE
    ):
        return False

    from .models import Order

    try:
        order = Order.objects.get(pk=order_id)
    except Order.DoesNotExist:
        return False

    if not order.whatsapp_updates_opt_in:
        return False

    recipient = _recipient(order.shipping_phone)
    if len(recipient) < 8:
        return False

    payload = {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "to": recipient,
        "type": "template",
        "template": {
            "name": settings.WHATSAPP_ORDER_TEMPLATE,
            "language": {"code": settings.WHATSAPP_TEMPLATE_LANGUAGE},
            "components": [{
                "type": "body",
                "parameters": [
                    {"type": "text", "text": order.order_number},
                    {"type": "text", "text": order.shipping_name[:150]},
                    {"type": "text", "text": order.get_status_display()},
                    {"type": "text", "text": f"KES {order.total:,.2f}"},
                ],
            }],
        },
    }
    url = (
        f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/"
        f"{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    )
    try:
        response = requests.post(
            url,
            json=payload,
            headers={"Authorization": f"Bearer {settings.WHATSAPP_CLOUD_API_TOKEN}"},
            timeout=12,
        )
        if not response.ok:
            logger.warning("WhatsApp order update failed: HTTP %s", response.status_code)
            return False
        return True
    except requests.RequestException as exc:
        logger.warning("WhatsApp order update could not be sent: %s", type(exc).__name__)
        return False
