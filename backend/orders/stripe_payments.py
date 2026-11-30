import hashlib
import hmac
import json
import logging
import time
from urllib.parse import urlparse
from decimal import Decimal, ROUND_HALF_UP

import requests
from django.conf import settings
from django.db import transaction

logger = logging.getLogger(__name__)
STRIPE_API = "https://api.stripe.com/v1"


class StripePaymentError(Exception):
    pass


def is_configured():
    site_url = (settings.PUBLIC_SITE_URL or "").strip()
    parsed = urlparse(site_url)
    local_url = parsed.hostname in ("localhost", "127.0.0.1")
    placeholder_url = not parsed.hostname or parsed.hostname.endswith(".example")
    production_url_ready = parsed.scheme == "https" and not local_url and not placeholder_url
    site_ready = bool(site_url) and (settings.DEBUG or production_url_ready)
    return bool(settings.STRIPE_SECRET_KEY and settings.STRIPE_WEBHOOK_SECRET and settings.STRIPE_CURRENCY == "kes" and site_ready)


def create_checkout_session(order):
    if not is_configured():
        raise StripePaymentError("Card payments are not configured yet.")
    if order.card_provider == "stripe" and order.card_reference:
        try:
            existing_response = requests.get(
                f"{STRIPE_API}/checkout/sessions/{order.card_reference}",
                auth=(settings.STRIPE_SECRET_KEY, ""),
                timeout=12,
            )
            existing = existing_response.json()
        except (requests.RequestException, ValueError) as exc:
            raise StripePaymentError("We couldn't check your existing card session. Please try again shortly.") from exc
        if not existing_response.ok:
            raise StripePaymentError("We couldn't check your existing card session. Please try again shortly.")
        if existing.get("status") == "open" and existing.get("url"):
            return {"status": "pending", "provider": "stripe", "reference": order.card_reference, "redirect_url": existing["url"], "message": "Continue to your secure card payment."}
        if existing.get("status") == "complete":
            try:
                paid_amount = int(existing.get("amount_total") or 0)
            except (TypeError, ValueError):
                paid_amount = 0
            payment_matches = (
                existing.get("payment_status") == "paid"
                and paid_amount == int((Decimal(order.total) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
                and str(existing.get("currency") or "").lower() == settings.STRIPE_CURRENCY
                and str((existing.get("metadata") or {}).get("order_number") or "") == order.order_number
            )
            if payment_matches:
                Order = type(order)
                with transaction.atomic():
                    current = Order.objects.select_for_update().get(pk=order.pk)
                    if (
                        current.card_provider == "stripe"
                        and current.card_reference == order.card_reference
                        and current.status == Order.Status.PENDING_PAYMENT
                    ):
                        current.status = Order.Status.PAID
                        current.save(update_fields=["status", "updated_at"])
                return {"status": "paid", "provider": "stripe", "reference": order.card_reference, "message": "Card payment has already been received."}
            raise StripePaymentError("Your card payment is still being confirmed. Please check the order status.")
        order.card_reference = ""
        order.save(update_fields=["card_reference", "updated_at"])
    amount = int((Decimal(order.total) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    if amount < 50:
        raise StripePaymentError("The card payment amount is below Stripe's minimum.")
    site_url = settings.PUBLIC_SITE_URL.rstrip("/")
    payload = {
        "mode": "payment",
        "success_url": f"{site_url}/orders/{order.order_number}?payment=success&session_id={{CHECKOUT_SESSION_ID}}",
        "cancel_url": f"{site_url}/orders/{order.order_number}?payment=cancelled",
        "client_reference_id": order.order_number,
        "metadata[order_number]": order.order_number,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": settings.STRIPE_CURRENCY,
        "line_items[0][price_data][unit_amount]": str(amount),
        "line_items[0][price_data][product_data][name]": f"LarkTribe order {order.order_number}",
        "line_items[0][price_data][product_data][description]": "Fashion order from LarkTribe",
        "payment_method_types[0]": "card",
    }
    email = order.guest_email or (order.user.email if order.user_id else "")
    if email:
        payload["customer_email"] = email
    try:
        response = requests.post(
            f"{STRIPE_API}/checkout/sessions",
            data=payload,
            auth=(settings.STRIPE_SECRET_KEY, ""),
            timeout=20,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        logger.exception("Stripe Checkout request failed for order %s", order.order_number)
        raise StripePaymentError("Card payment could not be started. Please try again.") from exc
    if not response.ok or not data.get("url"):
        logger.error("Stripe Checkout rejected order %s: %s", order.order_number, data.get("error", {}).get("message", "unknown error"))
        raise StripePaymentError("Card payment could not be started. Please try again.")
    order.card_provider = "stripe"
    order.card_reference = data.get("id", "")
    order.card_redirect_url = ""
    order.save(update_fields=["card_provider", "card_reference", "card_redirect_url", "updated_at"])
    return {"status": "pending", "provider": "stripe", "reference": data.get("id"), "redirect_url": data["url"], "message": "Continue to the secure card payment page."}


def verify_webhook_signature(payload, signature_header, tolerance=300):
    if not settings.STRIPE_WEBHOOK_SECRET or not signature_header:
        return False
    parts = {}
    for item in signature_header.split(","):
        if "=" in item:
            key, value = item.split("=", 1)
            parts.setdefault(key, []).append(value)
    try:
        timestamp = int(parts["t"][0])
        signatures = parts["v1"]
    except (KeyError, ValueError, IndexError):
        return False
    if abs(time.time() - timestamp) > tolerance:
        return False
    signed = str(timestamp).encode() + b"." + payload
    expected = hmac.new(settings.STRIPE_WEBHOOK_SECRET.encode(), signed, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(expected, value) for value in signatures)


def minor_units(amount):
    return int((Decimal(amount) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def verify_and_apply_order(order):
    """Verify an existing Checkout Session with Stripe before changing order state."""
    if not is_configured() or not order.card_reference:
        return False
    try:
        response = requests.get(
            f"{STRIPE_API}/checkout/sessions/{order.card_reference}",
            auth=(settings.STRIPE_SECRET_KEY, ""),
            timeout=8,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise StripePaymentError("Card payment verification is temporarily unavailable.") from exc
    if not response.ok:
        raise StripePaymentError("Stripe could not verify this payment yet.")
    try:
        paid_amount = int(data.get("amount_total") or 0)
    except (TypeError, ValueError):
        return False
    valid = (
        data.get("status") == "complete"
        and data.get("payment_status") == "paid"
        and paid_amount == int((Decimal(order.total) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
        and str(data.get("currency") or "").lower() == settings.STRIPE_CURRENCY
        and str((data.get("metadata") or {}).get("order_number") or "") == order.order_number
    )
    if not valid:
        return False
    Order = type(order)
    with transaction.atomic():
        current = Order.objects.select_for_update().get(pk=order.pk)
        if current.card_provider != "stripe" or current.card_reference != order.card_reference:
            return False
        if current.status == Order.Status.PENDING_PAYMENT:
            current.status = Order.Status.PAID
            current.save(update_fields=["status", "updated_at"])
        return current.status == Order.Status.PAID
