import hashlib
import hmac
import logging
import secrets
import time
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlparse

import requests
from django.conf import settings
from django.db import transaction

logger = logging.getLogger(__name__)
PAYSTACK_API = "https://api.paystack.co"


class PaystackPaymentError(Exception):
    pass


def is_configured():
    site_url = (settings.PUBLIC_SITE_URL or "").strip()
    parsed = urlparse(site_url)
    local_url = parsed.hostname in ("localhost", "127.0.0.1")
    placeholder_url = not parsed.hostname or parsed.hostname.endswith(".example")
    production_url_ready = parsed.scheme == "https" and not local_url and not placeholder_url
    site_ready = bool(site_url) and (settings.DEBUG or production_url_ready)
    return bool(settings.PAYSTACK_SECRET_KEY and settings.PAYSTACK_WEBHOOK_SECRET and settings.PAYSTACK_CURRENCY == "KES" and site_ready)


def minor_units(amount):
    return int((Decimal(amount) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def create_checkout_session(order):
    if not is_configured():
        raise PaystackPaymentError("Paystack card payments are not configured yet.")
    email = order.guest_email or (order.user.email if order.user_id else "")
    if not email:
        raise PaystackPaymentError("A valid email address is required for card payment.")
    if order.card_provider == "paystack" and order.card_reference:
        existing = verify_transaction(order.card_reference)
        existing_status = str(existing.get("status") or "").lower()
        if existing_status == "success":
            if verify_and_apply_order(order):
                return {"status": "paid", "provider": "paystack", "reference": order.card_reference, "message": "Card payment has already been received."}
            raise PaystackPaymentError("This card payment is being confirmed. Check the order status shortly.")
        if existing_status in ("pending", "ongoing"):
            if order.card_redirect_url:
                return {"status": "pending", "provider": "paystack", "reference": order.card_reference, "redirect_url": order.card_redirect_url, "message": "Continue your secure Paystack payment."}
            raise PaystackPaymentError("A card payment is already in progress. Please check its status.")
        order.card_reference = ""
        order.card_redirect_url = ""
        order.save(update_fields=["card_reference", "card_redirect_url", "updated_at"])
    amount = minor_units(order.total)
    minimum_amount = 300 if settings.PAYSTACK_CURRENCY == "KES" else 1
    if amount < minimum_amount:
        raise PaystackPaymentError("The card payment amount is below Paystack's minimum for this currency.")
    reference = f"{order.order_number}-{secrets.token_hex(4)}"
    site_url = settings.PUBLIC_SITE_URL.rstrip("/")
    payload = {
        "email": email,
        "amount": amount,
        "currency": settings.PAYSTACK_CURRENCY,
        "reference": reference,
        "callback_url": f"{site_url}/orders/{order.order_number}?payment=success&provider=paystack",
        "channels": ["card"],
        "metadata": {
            "order_number": order.order_number,
            "custom_fields": [
                {"display_name": "Order number", "variable_name": "order_number", "value": order.order_number}
            ],
        },
    }
    try:
        response = requests.post(
            f"{PAYSTACK_API}/transaction/initialize",
            json=payload,
            headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}", "Content-Type": "application/json"},
            timeout=20,
        )
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        logger.warning("Paystack initialization failed for order %s: %s", order.order_number, type(exc).__name__)
        raise PaystackPaymentError("Card payment could not be started. Please try again.") from exc
    details = data.get("data") or {}
    if not response.ok or not data.get("status") or not details.get("authorization_url"):
        logger.warning("Paystack rejected checkout initialization for order %s", order.order_number)
        raise PaystackPaymentError("Card payment could not be started. Please try again.")
    order.card_provider = "paystack"
    order.card_reference = reference
    order.card_redirect_url = details["authorization_url"]
    order.save(update_fields=["card_provider", "card_reference", "card_redirect_url", "updated_at"])
    return {
        "status": "pending",
        "provider": "paystack",
        "reference": reference,
        "redirect_url": details["authorization_url"],
        "message": "Continue to the secure Paystack payment page.",
    }


def verify_webhook_signature(payload, signature_header, legacy_signature=""):
    if signature_header and settings.PAYSTACK_WEBHOOK_SECRET:
        timestamp = None
        signatures = []
        for part in signature_header.split(","):
            key, separator, value = part.strip().partition("=")
            if not separator:
                continue
            if key == "t":
                if timestamp is not None or not value.isdigit():
                    return False
                timestamp = int(value)
            elif key == "v1":
                _, separator, signature = value.partition(":")
                if separator:
                    signatures.append(signature)
        if timestamp is None or abs(time.time() - timestamp) > 300:
            return False
        expected = hmac.new(
            settings.PAYSTACK_WEBHOOK_SECRET.encode(),
            str(timestamp).encode() + b"." + payload,
            hashlib.sha512,
        ).hexdigest()
        return any(hmac.compare_digest(expected, signature) for signature in signatures)

    if legacy_signature and settings.PAYSTACK_SECRET_KEY:
        expected = hmac.new(settings.PAYSTACK_SECRET_KEY.encode(), payload, hashlib.sha512).hexdigest()
        return hmac.compare_digest(expected, legacy_signature)
    return False


def verify_transaction(reference):
    if not is_configured() or not reference:
        raise PaystackPaymentError("Paystack verification is not configured.")
    try:
        response = requests.get(
            f"{PAYSTACK_API}/transaction/verify/{reference}",
            headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
            timeout=8,
        )
        payload = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise PaystackPaymentError("Payment verification is temporarily unavailable.") from exc
    if not response.ok or not payload.get("status"):
        raise PaystackPaymentError("Paystack could not verify this payment yet.")
    return payload.get("data") or {}


def verify_and_apply_order(order):
    data = verify_transaction(order.card_reference)
    try:
        paid_amount = int(data.get("amount") or 0)
    except (TypeError, ValueError):
        return False
    valid = (
        data.get("status") == "success"
        and str(data.get("reference") or "") == order.card_reference
        and paid_amount == minor_units(order.total)
        and str(data.get("currency") or "").upper() == settings.PAYSTACK_CURRENCY
        and str((data.get("metadata") or {}).get("order_number") or "") == order.order_number
    )
    if not valid:
        return False
    Order = type(order)
    with transaction.atomic():
        current = Order.objects.select_for_update().get(pk=order.pk)
        if current.card_provider != "paystack" or current.status != Order.Status.PENDING_PAYMENT:
            return current.status == Order.Status.PAID
        current.status = Order.Status.PAID
        current.save(update_fields=["status", "updated_at"])
    return True
