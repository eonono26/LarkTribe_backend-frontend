from django.conf import settings

from . import paystack_payments, stripe_payments


class CardPaymentError(Exception):
    pass


def available_providers():
    configured = {
        "stripe": stripe_payments.is_configured(),
        "paystack": paystack_payments.is_configured(),
    }
    preference = settings.CARD_PAYMENT_PROVIDER
    if preference in ("stripe", "paystack"):
        return [preference] if configured.get(preference) else []
    if preference == "auto":
        if configured["stripe"]:
            return ["stripe"]
        if configured["paystack"]:
            return ["paystack"]
    return []


def is_configured():
    return bool(available_providers())


def create_checkout_session(order):
    providers = available_providers()
    if not providers:
        raise CardPaymentError("Card payments are not configured yet.")
    provider = providers[0]
    if order.card_provider and order.card_provider != provider:
        raise CardPaymentError("This order already has a payment session with another provider. Complete it or place a new order.")
    try:
        if provider == "stripe":
            return stripe_payments.create_checkout_session(order)
        return paystack_payments.create_checkout_session(order)
    except (stripe_payments.StripePaymentError, paystack_payments.PaystackPaymentError) as exc:
        raise CardPaymentError(str(exc)) from exc
