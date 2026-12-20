import uuid
import logging
from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, views, status
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, NotFound
from . import mpesa, stripe_payments, card_payments, paystack_payments
from .models import Order, OrderItem, Coupon, MpesaTransaction, ReturnRequest
from integrations.models import PaymentSettings
from .serializers import OrderSerializer, CheckoutSerializer
from cart.views import get_or_create_cart
from catalog.models import Product, ProductVariant

# Standing incentive to check out signed in rather than as a guest — shown on the
# storefront's Member Login tab and applied here whenever request.user is authenticated.
MEMBER_DISCOUNT_PERCENT = Decimal("5")

logger = logging.getLogger(__name__)
MAX_MPESA_ATTEMPTS_PER_ORDER = 5


def _whole(value) -> Decimal:
    """Round to whole shillings so what the shopper sees is exactly what M-Pesa charges."""
    return Decimal(value).quantize(Decimal("1"), rounding=ROUND_HALF_UP)


class CheckoutView(views.APIView):
    """
    Guest checkout: only guest_email required, no auth.
    Member checkout: request.user is authenticated, guest_email ignored, and eligible
    first-time customers receive MEMBER_DISCOUNT_PERCENT off the subtotal.
    Mirrors the "Member Login / Guest Checkout" toggle on the storefront.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        method = data["payment_method"]
        payment_settings = PaymentSettings.current()
        if method == Order.PaymentMethod.MPESA and not payment_settings.mpesa_enabled:
            raise ValidationError("M-Pesa is currently disabled. Please choose another payment method.")
        if method == Order.PaymentMethod.CARD and not payment_settings.card_enabled:
            raise ValidationError("Card payments are currently disabled. Please choose another payment method.")
        if method == Order.PaymentMethod.COD and not payment_settings.cod_enabled:
            raise ValidationError("Cash on Delivery is currently disabled. Please choose another payment method.")
        if method == Order.PaymentMethod.CARD and not card_payments.is_configured():
            raise ValidationError("Card payments are not configured yet. Please choose M-Pesa or Cash on Delivery.")

        mpesa_phone = ""
        if method == Order.PaymentMethod.MPESA:
            if not mpesa.is_configured():
                raise ValidationError("M-Pesa is temporarily unavailable. Please choose Cash on Delivery.")
            try:
                mpesa_phone = mpesa.normalize_phone(data.get("mpesa_phone") or data["shipping_phone"])
            except mpesa.MpesaError as exc:
                raise ValidationError(str(exc))

        cart = get_or_create_cart(request)
        if not cart.items.exists():
            raise ValidationError("Cart is empty.")

        if not request.user.is_authenticated and not data.get("guest_email"):
            raise ValidationError("guest_email is required for guest checkout.")

        # Re-check stock for the exact color/size in the bag, so something that
        # sold out since it was added is caught here with a clear message
        # instead of becoming an order we can't fulfil.
        for line in cart.items.select_related("product", "variant"):
            available = line.variant.stock if line.variant else line.product.stock
            if line.quantity > available:
                label = (
                    " / ".join(filter(None, [line.variant.color, line.variant.size]))
                    if line.variant else ""
                )
                name = f"{line.product.name} ({label})" if label else line.product.name
                if available <= 0:
                    raise ValidationError(f"{name} is now out of stock. Please remove it from your bag.")
                raise ValidationError(f"Only {available} of {name} left. Please lower the quantity.")

        subtotal = cart.total
        coupon_discount = Decimal("0")
        coupon_code = data.get("coupon_code", "")
        if coupon_code:
            coupon = Coupon.objects.filter(code=coupon_code.strip(), active=True).first()
            if not coupon:
                raise ValidationError("Invalid coupon code.")
            if coupon.valid_until and coupon.valid_until <= timezone.now():
                raise ValidationError("This coupon has expired.")
            if coupon.amount_off is not None:
                coupon_discount = _whole(coupon.amount_off)
            elif coupon.percent_off is not None:
                coupon_discount = _whole(subtotal * Decimal(coupon.percent_off) / Decimal("100"))
            else:
                logger.error("Active coupon %s has no discount configured", coupon.code)
                raise ValidationError("This coupon is not configured correctly. Please remove it or contact support.")
            coupon_discount = min(max(coupon_discount, Decimal("0")), subtotal)

        # Welcome incentive: award 5% only on the customer's first order.
        # Guests are not eligible; existing customers cannot repeatedly reuse it.
        is_first_order = (
            request.user.is_authenticated
            and not Order.objects.filter(user=request.user).exists()
        )
        member_discount = (
            _whole(subtotal * MEMBER_DISCOUNT_PERCENT / 100) if is_first_order else Decimal("0")
        )
        # Store coupon and member discounts separately; the order detail page
        # renders both rows, so combining them here would display the member
        # discount twice even though the charged total is correct.
        combined_discount = min(coupon_discount + member_discount, subtotal)
        # Keep the separately displayed discount rows consistent with the amount
        # actually deducted from the order.
        member_discount = max(Decimal("0"), combined_discount - coupon_discount)

        if data.get("shipping_lat") is not None and data.get("shipping_lng") is not None:
            from integrations.utils import delivery_quote
            shipping_fee = delivery_quote(data["shipping_lat"], data["shipping_lng"], subtotal)["fee"]
        else:
            shipping_fee = 0 if subtotal > 5000 else 250
        total = max(Decimal("0"), subtotal - combined_discount) + Decimal(str(shipping_fee))

        card_payment = None
        with transaction.atomic():
            order = Order.objects.create(
                user=request.user if request.user.is_authenticated else None,
                cart=cart,
                guest_email=data.get("guest_email") if not request.user.is_authenticated else None,
                order_number=uuid.uuid4().hex[:10].upper(),
                status=(Order.Status.PROCESSING if data["payment_method"] == Order.PaymentMethod.COD else Order.Status.PENDING_PAYMENT),
                payment_method=data["payment_method"],
                subtotal=subtotal,
                shipping_fee=shipping_fee,
                discount_total=coupon_discount,
                member_discount_total=member_discount,
                total=total,
                shipping_name=data["shipping_name"],
                shipping_phone=data["shipping_phone"],
                whatsapp_updates_opt_in=data.get("whatsapp_updates_opt_in", False),
                shipping_address=data["shipping_address"],
                shipping_city=data["shipping_city"],
                shipping_lat=data.get("shipping_lat"),
                shipping_lng=data.get("shipping_lng"),
                coupon_code=coupon_code,
            )
            for item in cart.items.select_related("product", "product__vendor", "variant").select_for_update():
                # Re-check and decrement inventory under a row lock so two
                # simultaneous checkouts cannot sell the same last item.
                if item.variant_id:
                    inventory = ProductVariant.objects.select_for_update().get(pk=item.variant_id)
                else:
                    inventory = Product.objects.select_for_update().get(pk=item.product_id)
                if item.quantity > inventory.stock:
                    raise ValidationError(
                        f"Only {inventory.stock} of {item.product.name} remain. Please update your bag."
                    )
                inventory.stock -= item.quantity
                inventory.save(update_fields=["stock"])

                OrderItem.objects.create(
                    order=order,
                    vendor=item.product.vendor,
                    product=item.product,
                    variant=item.variant,
                    variant_label=(
                        " / ".join(filter(None, [item.variant.color, item.variant.size]))
                        if item.variant else ""
                    ),
                    product_name=item.product.name,
                    unit_price=item.product.price,
                    quantity=item.quantity,
                )
            if method == Order.PaymentMethod.CARD:
                try:
                    card_payment = card_payments.create_checkout_session(order)
                except card_payments.CardPaymentError as exc:
                    raise ValidationError(str(exc))

        # AI fraud check (rule-based; see ai_services.engines.fraud) — flags high-risk
        # orders for the admin AI dashboard without blocking checkout.
        try:
            from ai_services.engines.fraud import score_order
            from ai_services.models import FraudSignal
            result = score_order(order)
            FraudSignal.objects.update_or_create(
                order=order,
                defaults=dict(risk_score=result["risk_score"], reasons=result["reasons"], flagged=result["flagged"]),
            )
        except Exception:
            pass

        # Order-confirmation notification (in-app / email per user preference).
        if order.user_id and order.status != Order.Status.PENDING_PAYMENT:
            try:
                from notifications.utils import notify
                from notifications.models import Notification
                notify(
                    order.user, title=f"Order {order.order_number} placed",
                    body=f"Your order of KES {order.total} has been received.",
                    category=Notification.Category.ORDER, channel=Notification.Channel.IN_APP,
                    link=f"/orders/{order.order_number}",
                )
            except Exception:
                # A notification failure must never turn a successfully-created
                # order into an HTTP 500 or make the shopper retry payment.
                logger.exception("Order %s created but its notification failed", order.order_number)

        body = OrderSerializer(order).data
        if method == Order.PaymentMethod.MPESA:
            body["payment"] = _start_mpesa_payment(order, mpesa_phone)
            order.refresh_from_db()
            body["status"] = order.status
        elif method == Order.PaymentMethod.CARD:
            body["payment"] = card_payment
        return Response(body, status=status.HTTP_201_CREATED)


def _start_mpesa_payment(order, phone):
    try:
        tx = mpesa.initiate_stk_push(order, phone)
        return {"status": "pending", "phone": tx.phone, "message": "Check your phone and enter your M-Pesa PIN."}
    except mpesa.MpesaError as exc:
        # Safaricom did not accept the prompt: cancel this pending checkout, release
        # its reserved stock, and leave the shopper's cart untouched for a retry.
        from .services import cancel_unpaid_order
        cancel_unpaid_order(order, reason=str(exc))
        return {"status": "error", "message": str(exc), "order_status": "cancelled"}
    except Exception:
        logger.exception("Unexpected M-Pesa initiation failure for order %s", order.order_number)
        from .services import cancel_unpaid_order
        cancel_unpaid_order(order, reason="Unexpected STK initiation failure")
        return {
            "status": "error",
            "order_status": "cancelled",
            "message": "M-Pesa could not start the payment. Your bag is unchanged; please try again.",
        }


class StripeWebhookView(views.APIView):
    """Stripe Checkout webhook. Payment is marked paid only after a signed event."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        import json
        if not stripe_payments.verify_webhook_signature(
            request.body, request.META.get("HTTP_STRIPE_SIGNATURE", "")
        ):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            event = json.loads(request.body.decode("utf-8"))
            event_type = event.get("type", "")
            session = event.get("data", {}).get("object", {})
        except (ValueError, UnicodeDecodeError):
            return Response({"detail": "Invalid event payload."}, status=status.HTTP_400_BAD_REQUEST)

        if event_type not in ("checkout.session.completed", "checkout.session.expired"):
            return Response({"received": True})

        order_number = (session.get("metadata") or {}).get("order_number") or session.get("client_reference_id")
        if not order_number:
            return Response({"received": True})
        try:
            with transaction.atomic():
                order = Order.objects.select_for_update().get(
                    order_number=order_number,
                    payment_method=Order.PaymentMethod.CARD,
                )
                if order.card_provider not in ("", "stripe"):
                    return Response({"received": True})
                if order.card_reference and session.get("id") != order.card_reference:
                    return Response({"received": True})
                if event_type == "checkout.session.completed":
                    expected = stripe_payments.minor_units(order.total)
                    if (
                        session.get("payment_status") == "paid"
                        and int(session.get("amount_total") or 0) == expected
                        and str(session.get("currency", "")).lower() == settings.STRIPE_CURRENCY
                        and order.status == Order.Status.PENDING_PAYMENT
                    ):
                        order.status = Order.Status.PAID
                        order.save(update_fields=["status", "updated_at"])
                elif order.status == Order.Status.PENDING_PAYMENT:
                    for item in order.items.select_related("variant").select_for_update():
                        if item.variant_id:
                            variant = ProductVariant.objects.select_for_update().get(pk=item.variant_id)
                            variant.stock += item.quantity
                            variant.save(update_fields=["stock"])
                        else:
                            product = Product.objects.select_for_update().get(pk=item.product_id)
                            product.stock += item.quantity
                            product.save(update_fields=["stock"])
                    order.status = Order.Status.CANCELLED
                    order.save(update_fields=["status", "updated_at"])
        except Order.DoesNotExist:
            return Response({"received": True})
        return Response({"received": True})


class PaystackWebhookView(views.APIView):
    """Paystack webhook; independently verifies the transaction before marking an order paid."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if not paystack_payments.verify_webhook_signature(
            request.body,
            request.META.get("HTTP_PAYSTACK_SIGNATURE", ""),
            request.META.get("HTTP_X_PAYSTACK_SIGNATURE", ""),
        ):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            event = request.data
            if event.get("event") != "charge.success":
                return Response({"received": True})
            data = event.get("data") or {}
            reference = str(data.get("reference") or "")
            metadata = data.get("metadata") or {}
            order_number = str(metadata.get("order_number") or "")
        except (AttributeError, TypeError, ValueError):
            return Response({"detail": "Invalid event payload."}, status=status.HTTP_400_BAD_REQUEST)

        if not reference or not order_number:
            return Response({"received": True})
        order = Order.objects.filter(
            order_number=order_number,
            payment_method=Order.PaymentMethod.CARD,
            card_provider="paystack",
            card_reference=reference,
        ).first()
        if not order:
            return Response({"received": True})
        try:
            paystack_payments.verify_and_apply_order(order)
        except paystack_payments.PaystackPaymentError:
            return Response({"detail": "Payment verification temporarily unavailable."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({"received": True})


class MpesaCallbackView(views.APIView):
    """Safaricom posts the STK Push result here. Public by necessity, so the URL
    carries a secret token and the CheckoutRequestID must match a pending attempt."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request, token):
        if token != settings.MPESA_CALLBACK_TOKEN:
            raise NotFound()
        try:
            cb = request.data["Body"]["stkCallback"]
            checkout_id = cb["CheckoutRequestID"]
            code = int(cb["ResultCode"])
        except (KeyError, TypeError, ValueError):
            logger.warning("Malformed M-Pesa callback: %s", request.data)
            return Response({"ResultCode": 0, "ResultDesc": "Accepted"})

        meta = {}
        for item in (cb.get("CallbackMetadata") or {}).get("Item", []):
            meta[item.get("Name")] = item.get("Value")

        mpesa.apply_stk_result(
            checkout_id, code, cb.get("ResultDesc", ""),
            receipt=str(meta.get("MpesaReceiptNumber", "") or ""),
            amount=meta.get("Amount"),
            raw=request.data,
            source="callback",
        )
        # Always acknowledge, otherwise Safaricom keeps retrying.
        return Response({"ResultCode": 0, "ResultDesc": "Accepted"})


def _payment_snapshot(order):
    tx = order.mpesa_transactions.first()
    if order.status != Order.Status.PENDING_PAYMENT and order.mpesa_receipt:
        state, message = "paid", "Payment received. Thank you!"
    elif order.status == Order.Status.CANCELLED:
        state, message = "expired", "This order was cancelled because payment was not completed."
    elif tx is None:
        state, message = "none", "No payment started yet."
    elif tx.status == MpesaTransaction.Status.PENDING:
        state, message = "pending", "Waiting for you to enter your M-Pesa PIN…"
    elif tx.status == MpesaTransaction.Status.SUCCESS:
        state, message = "paid", "Payment received. Thank you!"
    elif tx.status == MpesaTransaction.Status.REVIEW:
        state, message = "review", "We received your payment and are confirming it. We'll update this order shortly."
    else:
        state = tx.status  # failed | cancelled
        message = mpesa.friendly_failure(tx.result_code, tx.result_desc)
    return {
        "order_status": order.status,
        "payment_status": state,
        "message": message,
        "receipt": order.mpesa_receipt,
        "attempts": order.mpesa_transactions.count(),
    }


class PaymentStatusView(views.APIView):
    """Polled by the order page while the shopper is on the PIN prompt."""
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        if order.payment_method == Order.PaymentMethod.CARD:
            if order.status == Order.Status.PAID:
                state, message = "paid", "Card payment received. Thank you!"
            elif order.status == Order.Status.CANCELLED:
                state, message = "expired", "This card payment session expired."
            else:
                state, message = "pending", "Waiting for secure card payment confirmation."
            return Response({
                "order_status": order.status,
                "payment_status": state,
                "message": message,
                "receipt": "",
                "attempts": 0,
            })
        tx = order.mpesa_transactions.first()
        if tx and tx.status == MpesaTransaction.Status.PENDING:
            # Fallback for when the callback can't reach us (local dev, outage):
            # ask Daraja directly, at most once every 6 seconds per attempt.
            key = f"mpesa-q-{tx.pk}"
            if cache.add(key, 1, timeout=6) and (timezone.now() - tx.created_at).total_seconds() > 8:
                try:
                    mpesa.query_stk_status(tx)
                except mpesa.MpesaError:
                    pass
                order.refresh_from_db()
        return Response(_payment_snapshot(order))


class PayWithCardView(views.APIView):
    """Create a hosted checkout session with the configured card gateway."""
    permission_classes = [permissions.AllowAny]

    def post(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        if order.status != Order.Status.PENDING_PAYMENT or order.payment_method != Order.PaymentMethod.CARD:
            raise ValidationError("This order is not waiting for card payment.")
        if not cache.add(f"card-retry-{order.pk}", 1, timeout=20):
            raise ValidationError("A card checkout session was just requested. Please wait a moment.")
        try:
            payment = card_payments.create_checkout_session(order)
        except card_payments.CardPaymentError as exc:
            raise ValidationError(str(exc))
        return Response({"payment": payment})


class VerifyCardView(views.APIView):
    """Return the webhook-confirmed card payment state; never trust a browser redirect."""
    permission_classes = [permissions.AllowAny]

    def post(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        if order.payment_method != Order.PaymentMethod.CARD:
            raise ValidationError("This order does not use card payment.")
        if order.status == Order.Status.PENDING_PAYMENT:
            try:
                if order.card_provider == "paystack":
                    paystack_payments.verify_and_apply_order(order)
                elif order.card_provider == "stripe":
                    stripe_payments.verify_and_apply_order(order)
                order.refresh_from_db()
            except (paystack_payments.PaystackPaymentError, stripe_payments.StripePaymentError):
                pass
        if order.status == Order.Status.PAID:
            state, message = "paid", "Card payment received. Thank you!"
        elif order.status == Order.Status.CANCELLED:
            state, message = "expired", "This card payment session expired."
        else:
            state, message = "pending", "Waiting for the card provider to confirm payment."
        return Response({"order_status": order.status, "payment_status": state, "message": message})


class PayWithMpesaView(views.APIView):
    """(Re)send the PIN prompt for an unpaid M-Pesa order."""
    permission_classes = [permissions.AllowAny]

    def post(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        if order.status != Order.Status.PENDING_PAYMENT or order.payment_method != Order.PaymentMethod.MPESA:
            raise ValidationError("This order isn't waiting for an M-Pesa payment.")
        if order.mpesa_transactions.count() >= MAX_MPESA_ATTEMPTS_PER_ORDER:
            raise ValidationError("Too many payment attempts. Please contact support or place a new order.")

        last = order.mpesa_transactions.first()
        if last and last.status == MpesaTransaction.Status.PENDING:
            try:
                mpesa.query_stk_status(last)
            except mpesa.MpesaError:
                pass
            order.refresh_from_db()
            last.refresh_from_db()
            if order.status != Order.Status.PENDING_PAYMENT:
                return Response(_payment_snapshot(order))
            if last.status == MpesaTransaction.Status.PENDING and (timezone.now() - last.created_at).total_seconds() < 90:
                raise ValidationError("A prompt was just sent. Enter your PIN on your phone, or wait a minute to try again.")

        try:
            phone = mpesa.normalize_phone(request.data.get("phone") or order.shipping_phone)
            mpesa.initiate_stk_push(order, phone)
        except mpesa.MpesaError as exc:
            raise ValidationError(str(exc))
        return Response(_payment_snapshot(order))


class MyOrdersView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user)


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.AllowAny]
    queryset = Order.objects.all()
    lookup_field = "order_number"


class ReturnRequestView(views.APIView):
    """Create and list item-level return/exchange requests for a customer order."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if request.user.is_authenticated:
            qs = ReturnRequest.objects.filter(user=request.user)
        else:
            return Response({"detail": "Sign in to view return requests."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response([self._serialize(obj) for obj in qs.select_related("order", "order_item")])

    def post(self, request):
        order_number = str(request.data.get("order_number", "")).strip().upper()
        item_id = request.data.get("order_item")
        email = str(request.data.get("email", "")).strip().lower()
        try:
            order = Order.objects.get(order_number=order_number)
        except Order.DoesNotExist:
            raise NotFound("Order not found.")
        if order.user_id:
            if not request.user.is_authenticated or order.user_id != request.user.id:
                return Response({"detail": "Sign in with the account used for this order."}, status=status.HTTP_403_FORBIDDEN)
            email = request.user.email or email
        elif not email or email.lower() != (order.guest_email or "").lower():
            return Response({"detail": "Enter the email address used at guest checkout."}, status=status.HTTP_403_FORBIDDEN)
        if order.status != Order.Status.DELIVERED:
            raise ValidationError("Returns and exchanges can be requested after the order is delivered.")
        item = get_object_or_404(OrderItem, pk=item_id, order=order)
        try:
            quantity = int(request.data.get("quantity", 1))
        except (TypeError, ValueError):
            raise ValidationError("Quantity must be a whole number.")
        if quantity < 1 or quantity > item.quantity:
            raise ValidationError("Requested quantity must be between 1 and the quantity purchased.")
        if ReturnRequest.objects.filter(order_item=item, status__in=[
            ReturnRequest.Status.REQUESTED, ReturnRequest.Status.APPROVED,
            ReturnRequest.Status.ITEM_RECEIVED,
        ]).exists():
            raise ValidationError("There is already an open return request for this item.")
        reason = request.data.get("reason", "")
        if reason not in ReturnRequest.Reason.values:
            raise ValidationError({"reason": "Choose a valid return reason."})
        resolution = request.data.get("resolution", "refund")
        if resolution not in ("refund", "exchange"):
            raise ValidationError({"resolution": "Choose refund or exchange."})
        obj = ReturnRequest.objects.create(
            order=order, order_item=item,
            user=request.user if request.user.is_authenticated else None,
            contact_email=email, reason=reason, details=str(request.data.get("details", ""))[:2000],
            quantity=quantity, resolution=resolution,
        )
        return Response(self._serialize(obj), status=status.HTTP_201_CREATED)

    @staticmethod
    def _serialize(obj):
        return {
            "id": obj.id, "order_number": obj.order.order_number,
            "order_item": obj.order_item_id, "product_name": obj.order_item.product_name,
            "variant_label": obj.order_item.variant_label, "quantity": obj.quantity,
            "reason": obj.reason, "details": obj.details, "resolution": obj.resolution,
            "status": obj.status, "admin_note": obj.admin_note,
            "created_at": obj.created_at, "updated_at": obj.updated_at,
        }


class VendorOrderItemsView(generics.ListAPIView):
    """Vendor dashboard: order items belonging to that vendor's products."""
    serializer_class = None
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request, *args, **kwargs):
        from .serializers import VendorOrderItemSerializer
        if not hasattr(request.user, "vendor_profile"):
            return Response([])
        from .models import OrderItem
        items = OrderItem.objects.filter(vendor=request.user.vendor_profile).select_related("order").order_by("-order__created_at")
        return Response(VendorOrderItemSerializer(items, many=True).data)


class VendorOrderItemUpdateView(generics.UpdateAPIView):
    """Vendor dashboard: update fulfillment_status on one of the vendor's own order items."""
    from .serializers import VendorOrderItemSerializer
    serializer_class = VendorOrderItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if not hasattr(self.request.user, "vendor_profile"):
            return OrderItem.objects.none()
        return OrderItem.objects.filter(vendor=self.request.user.vendor_profile)

    def patch(self, request, *args, **kwargs):
        new_status = request.data.get("fulfillment_status")
        transitions = {
            OrderItem.FulfillmentStatus.PENDING: {OrderItem.FulfillmentStatus.PROCESSING},
            OrderItem.FulfillmentStatus.PROCESSING: {OrderItem.FulfillmentStatus.SHIPPED},
            OrderItem.FulfillmentStatus.SHIPPED: {OrderItem.FulfillmentStatus.DELIVERED},
        }
        valid = {choice[0] for choice in OrderItem.FulfillmentStatus.choices}
        if new_status not in valid:
            return Response(
                {"detail": f"fulfillment_status must be one of {sorted(valid)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Lock the item and its order so concurrent vendor updates cannot skip
        # fulfillment stages or dispatch an order that has not been paid/approved.
        with transaction.atomic():
            item = get_object_or_404(
                OrderItem.objects.select_for_update().select_related("order"),
                pk=self.kwargs["pk"],
                vendor=self.request.user.vendor_profile,
            )
            current = item.fulfillment_status
            if new_status == current:
                return Response(self.get_serializer(item).data)
            if new_status not in transitions.get(current, set()):
                return Response(
                    {"detail": f"Invalid fulfillment transition: {current} → {new_status}."},
                    status=status.HTTP_409_CONFLICT,
                )
            if item.order.status not in {
                Order.Status.PAID, Order.Status.PROCESSING, Order.Status.SHIPPED,
            }:
                return Response(
                    {"detail": "This order must be paid before its items can be fulfilled."},
                    status=status.HTTP_409_CONFLICT,
                )
            item.fulfillment_status = new_status
            item.save(update_fields=["fulfillment_status"])

        return Response(self.get_serializer(item).data)
