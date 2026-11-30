import re
from datetime import timedelta

from django.db.models import Count
from django.utils import timezone
# ai/views.py - Updated to include full image URLs

from django.shortcuts import get_object_or_404
from rest_framework import views, permissions, generics, status
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser
from catalog.models import Product
from catalog.serializers import ProductListSerializer
from orders.models import Order
from analytics.models import BehaviorEvent
from notifications.models import SupportTicket
from .engines import recommendations, search as search_engine, chatbot, pricing, forecasting, segmentation, fraud, marketing
from .models import ChatSession, ChatMessage, CustomerSegment, FraudSignal
from .serializers import ChatMessageSerializer, ChatAskSerializer, CustomerSegmentSerializer, FraudSignalSerializer


class IsAdminUser(permissions.BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and (u.is_staff or getattr(u, "role", None) == "admin")


class IsVendorOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and (u.is_staff or getattr(u, "role", None) in ("admin", "vendor"))


# ---------- Customer-facing AI ----------

class RecommendedForYouView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        session_key = request.query_params.get("session_key", "") or request.session.session_key or ""
        if not session_key and not request.user.is_authenticated:
            request.session.save()
            session_key = request.session.session_key or ""
        products = recommendations.recommend_for_user(
            user=request.user if request.user.is_authenticated else None,
            session_key=session_key,
            limit=int(request.query_params.get("limit", 12)),
        )
        # Pass request context to serializer so image URLs are absolute
        return Response(ProductListSerializer(products, many=True, context={'request': request}).data)


class SimilarProductsView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)
        products = recommendations.similar_products(product, limit=int(request.query_params.get("limit", 8)))
        return Response(ProductListSerializer(products, many=True, context={'request': request}).data)


class FrequentlyBoughtTogetherView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)
        products = recommendations.frequently_bought_with(product, limit=int(request.query_params.get("limit", 6)))
        return Response(ProductListSerializer(products, many=True, context={'request': request}).data)


class SmartSearchView(views.APIView):
    """Search with typo correction; falls back to corrected query automatically."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        query = request.query_params.get("q", "")
        products, used_query, was_corrected = search_engine.smart_search(query)
        return Response({
            "query": query,
            "used_query": used_query,
            "corrected": was_corrected,
            "results": ProductListSerializer(products, many=True, context={'request': request}).data,
        })


def _measurement_distance(measurement, value):
    numbers = [float(x) for x in re.findall(r"[-+]?\d+(?:\.\d+)?", str(value or ""))]
    if not numbers:
        return None
    low = min(numbers)
    high = max(numbers) if len(numbers) > 1 else low
    gap = 0 if low <= measurement <= high else min(abs(measurement - low), abs(measurement - high))
    return gap / max(measurement, 1)


def _age_range_months(value):
    text = str(value or "").lower().replace("–", "-").replace("to", "-")
    numbers = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", text)]
    if not numbers:
        return None
    multiplier = 12 if "year" in text or "yr" in text else 1
    if len(numbers) == 1:
        return (numbers[0] * multiplier, numbers[0] * multiplier)
    return (numbers[0] * multiplier, numbers[1] * multiplier)


class SizeRecommendationView(views.APIView):
    """Measurement-based size guidance using the product's own admin size chart."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        product_id = request.data.get("product_id")
        try:
            product = Product.objects.select_related("size_guide").prefetch_related("variants").get(
                pk=product_id, status=Product.Status.ACTIVE
            )
        except (Product.DoesNotExist, TypeError, ValueError):
            return Response({"size": None, "reason": "This product is not available.", "disclaimer": "Size guidance is an estimate, not a fit guarantee."}, status=status.HTTP_404_NOT_FOUND)

        height = request.data.get("height_cm")
        chest = request.data.get("chest_cm")
        age_months = request.data.get("age_months")
        try:
            height = float(height) if height not in (None, "") else None
            chest = float(chest) if chest not in (None, "") else None
            age_months = float(age_months) if age_months not in (None, "") else None
        except (TypeError, ValueError):
            raise ValidationError("Enter valid height, chest or age measurements.")
        if not any(v is not None for v in (height, chest, age_months)):
            raise ValidationError("Enter a height, chest measurement or age.")

        guide = product.size_guide
        if not guide or not guide.columns or not guide.rows:
            return Response({
                "size": None,
                "alternatives": [],
                "confidence": "low",
                "in_stock": None,
                "reason": "A size chart has not been added for this product yet.",
                "tip": "Check the product size details or contact the store for help.",
                "disclaimer": "Size guidance is an estimate, not a fit guarantee.",
            })

        columns = [str(value).strip().lower() for value in guide.columns]
        size_idx = next((i for i, name in enumerate(columns) if "size" in name), 0)
        height_idx = next((i for i, name in enumerate(columns) if "height" in name), None)
        chest_idx = next((i for i, name in enumerate(columns) if "chest" in name or "bust" in name), None)
        age_idx = next((i for i, name in enumerate(columns) if "age" in name), None)
        ranked = []
        for row in guide.rows:
            if not isinstance(row, (list, tuple)) or size_idx >= len(row):
                continue
            label = str(row[size_idx]).strip()
            if not label:
                continue
            score, used = 0.0, 0
            if height is not None and height_idx is not None and height_idx < len(row):
                distance = _measurement_distance(height, row[height_idx])
                if distance is not None:
                    score += distance
                    used += 1
            if chest is not None and chest_idx is not None and chest_idx < len(row):
                distance = _measurement_distance(chest, row[chest_idx])
                if distance is not None:
                    score += distance
                    used += 1
            if age_months is not None and age_idx is not None and age_idx < len(row):
                age_range = _age_range_months(row[age_idx])
                if age_range:
                    low, high = age_range
                    age_gap = 0 if low <= age_months <= high else min(abs(age_months - low), abs(age_months - high))
                    score += age_gap / max(age_months, 1)
                    used += 1
            if used:
                ranked.append((score / used, label))

        if not ranked:
            return Response({
                "size": None,
                "alternatives": [],
                "confidence": "low",
                "in_stock": None,
                "reason": "The available size chart does not include the measurements you entered.",
                "tip": guide.notes,
                "disclaimer": "Size guidance is an estimate, not a fit guarantee.",
            })

        ranked.sort(key=lambda item: item[0])
        best_score, best_size = ranked[0]
        variant_sizes = list(product.variants.all())
        matching = [variant for variant in variant_sizes if (variant.size or "").strip().lower() == best_size.lower()]
        in_stock = sum(v.stock for v in matching) > 0 if matching else (product.stock > 0 if not variant_sizes else False)
        confidence = "high" if best_score <= 0.05 else "medium" if best_score <= 0.15 else "low"
        used_measurements = [name for name, value in (("height", height), ("chest", chest), ("age", age_months)) if value is not None]
        reason = "Closest match to your " + " and ".join(used_measurements) + " measurements."
        return Response({
            "size": best_size,
            "alternatives": [label for _, label in ranked[1:3]],
            "confidence": confidence,
            "in_stock": in_stock,
            "reason": reason,
            "tip": guide.notes,
            "disclaimer": "Size guidance is an estimate, not a fit guarantee. Compare the size chart if you prefer a looser or closer fit.",
        })


class ImageSearchView(views.APIView):
    """Upload a photo to find visually similar items (see engines/search.py for caveats)."""
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser]

    def post(self, request):
        image = request.FILES.get("image")
        if not image:
            return Response({"detail": "image file is required"}, status=status.HTTP_400_BAD_REQUEST)
        products = search_engine.image_search(image)
        return Response(ProductListSerializer(products, many=True, context={'request': request}).data)


class ChatbotView(views.APIView):
    """Shopping assistant for product discovery, order questions, and real support-ticket creation."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ChatAskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        session_key = request.data.get("session_key", "")

        session = None
        if data.get("session_id"):
            sessions = ChatSession.objects.filter(id=data["session_id"])
            if request.user.is_authenticated:
                sessions = sessions.filter(user=request.user)
            else:
                sessions = sessions.filter(user__isnull=True, session_key=session_key)
            session = sessions.first()
        if not session:
            session = ChatSession.objects.create(
                user=request.user if request.user.is_authenticated else None,
                session_key=session_key,
            )

        latest_bot = session.messages.filter(sender=ChatMessage.Sender.BOT).order_by("-created_at").first()
        awaiting_ticket_details = bool(
            latest_bot and "describe the issue in one message" in latest_bot.text.lower()
        )
        awaiting_order_number = bool(
            latest_bot and "send your order number and i'll check" in latest_bot.text.lower()
        )
        ChatMessage.objects.create(session=session, sender="user", text=data["message"])

        if awaiting_ticket_details:
            if request.user.is_authenticated:
                ticket = SupportTicket.objects.create(
                    user=request.user,
                    subject="Shopping assistant support request",
                    message=data["message"],
                )
                reply_text = f"Your support ticket #{ticket.id} has been created. Our team will follow up from your account's Support page."
            else:
                reply_text = "Please sign in before sending a support request. Then open Account → Support to submit your message."
            products = []
        else:
            reply_text, products = chatbot.answer(
                data["message"],
                user=request.user if request.user.is_authenticated else None,
                awaiting_order_number=awaiting_order_number,
            )

        bot_msg = ChatMessage.objects.create(session=session, sender="bot", text=reply_text)
        if products:
            bot_msg.products.set([p.id for p in products])

        return Response({
            "session_id": session.id,
            "reply": ChatMessageSerializer(bot_msg, context={'request': request}).data
        })


# ---------- Vendor-facing AI ----------

class VendorPricingSuggestionsView(views.APIView):
    """AI Sales Insights: dynamic pricing suggestions for a vendor's own catalog."""
    permission_classes = [IsVendorOrAdmin]

    def get(self, request):
        if not hasattr(request.user, "vendor_profile"):
            return Response([])
        products = Product.objects.filter(vendor=request.user.vendor_profile, status=Product.Status.ACTIVE)
        return Response([pricing.suggest_price(p) for p in products])


class VendorDemandForecastView(views.APIView):
    """AI Sales Insights: sales/inventory forecasting for a vendor's own catalog."""
    permission_classes = [IsVendorOrAdmin]

    def get(self, request):
        if not hasattr(request.user, "vendor_profile"):
            return Response([])
        products = Product.objects.filter(vendor=request.user.vendor_profile, status=Product.Status.ACTIVE)
        return Response([forecasting.forecast_product_demand(p) for p in products])


class ApplyVendorPricingView(views.APIView):
    """Apply an AI-generated suggested price to one of the vendor's own products."""
    permission_classes = [IsVendorOrAdmin]

    def post(self, request, product_id):
        if not hasattr(request.user, "vendor_profile"):
            return Response({"detail": "Vendor profile is required."}, status=status.HTTP_403_FORBIDDEN)
        product = get_object_or_404(
            Product,
            id=product_id,
            vendor=request.user.vendor_profile,
        )
        result = pricing.suggest_price(product)
        product.price = result["suggested_price"]
        product.save(update_fields=["price"])
        return Response({
            "product_id": product.id,
            "previous_price": float(result["current_price"]),
            "current_price": float(product.price),
            "change_percent": result["change_percent"],
            "reason": result["reason"],
        })


class RequestVendorReorderView(views.APIView):
    """Create a real replenishment support request from an AI demand forecast."""
    permission_classes = [IsVendorOrAdmin]

    def post(self, request, product_id):
        if not hasattr(request.user, "vendor_profile"):
            return Response({"detail": "Vendor profile is required."}, status=status.HTTP_403_FORBIDDEN)
        product = get_object_or_404(
            Product,
            id=product_id,
            vendor=request.user.vendor_profile,
        )
        forecast = forecasting.forecast_product_demand(product)
        if not forecast["reorder_recommended"]:
            return Response({
                "detail": "This product is not currently below its AI reorder point.",
                "forecast": forecast,
            }, status=status.HTTP_400_BAD_REQUEST)

        ticket = SupportTicket.objects.create(
            user=request.user,
            subject=f"Replenishment request: {product.name}",
            message=(
                f"AI reorder request for product #{product.id} ({product.name}). "
                f"Suggested quantity: {forecast['reorder_quantity']} units. "
                f"Current stock: {forecast['current_stock']}; reorder point: {forecast['reorder_point']}."
            ),
        )
        return Response({
            "ticket_id": ticket.id,
            "product_id": product.id,
            "reorder_quantity": forecast["reorder_quantity"],
            "detail": "Replenishment request submitted to LarkTribe operations.",
        }, status=status.HTTP_201_CREATED)


# ---------- Admin AI dashboard ----------

class AdminAIDashboardView(views.APIView):
    """Single payload for the admin 'AI Dashboard': segmentation, churn, forecast, fraud, marketing."""
    permission_classes = [IsAdminUser]

    def get(self, request):
        segments = CustomerSegment.objects.all()
        since = timezone.now() - timedelta(days=30)
        top_cities = (
            BehaviorEvent.objects.filter(
                event_type=BehaviorEvent.EventType.LOCATION_PING,
                created_at__gte=since,
            )
            .exclude(city="")
            .values("city")
            .annotate(visits=Count("id"), sessions=Count("session_key", distinct=True))
            .order_by("-visits")[:10]
        )
        segment_breakdown = {}
        for s in segments:
            segment_breakdown[s.segment] = segment_breakdown.get(s.segment, 0) + 1

        return Response({
            "customer_segments": segment_breakdown,
            "top_cities": list(top_cities),
            "at_risk_customers": CustomerSegmentSerializer(
                segments.filter(segment__in=["at_risk", "churned"]).order_by("-monetary")[:10], many=True
            ).data,
            "sales_forecast": forecasting.sales_forecast_overview(),
            "flagged_orders": FraudSignalSerializer(
                FraudSignal.objects.filter(flagged=True, reviewed=False)[:10], many=True
            ).data,
            "marketing_suggestions": marketing.generate_suggestions(),
        })


class RecomputeSegmentsView(views.APIView):
    """Admin trigger to recompute RFM segments + churn scores for all customers."""
    permission_classes = [IsAdminUser]

    def post(self, request):
        count = segmentation.recompute_all_segments()
        return Response({"updated": count})


class CustomerSegmentListView(generics.ListAPIView):
    serializer_class = CustomerSegmentSerializer
    permission_classes = [IsAdminUser]
    queryset = CustomerSegment.objects.all()
    filterset_fields = ["segment"]


class FraudSignalListView(generics.ListAPIView):
    serializer_class = FraudSignalSerializer
    permission_classes = [IsAdminUser]
    queryset = FraudSignal.objects.all()


class ScoreOrderFraudView(views.APIView):
    """Runs fraud scoring for an order (called from checkout / order-detail admin action)."""
    permission_classes = [IsAdminUser]

    def post(self, request, order_id):
        order = get_object_or_404(Order, id=order_id)
        result = fraud.score_order(order)
        signal, _ = FraudSignal.objects.update_or_create(
            order=order,
            defaults=dict(risk_score=result["risk_score"], reasons=result["reasons"], flagged=result["flagged"]),
        )
        return Response(FraudSignalSerializer(signal).data)