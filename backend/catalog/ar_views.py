"""Authenticated 3D generation controls and public product AR status."""
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .ar_services import (
    ARConfigurationError, ARProviderError, create_meshy_asset, sync_meshy_asset,
)
from .models import Product, Product3DAsset


def _asset_payload(asset):
    return {
        "id": asset.id,
        "color": asset.color,
        "status": asset.status,
        "progress": asset.progress,
        "model_glb_url": asset.model_glb_url,
        "model_usdz_url": asset.model_usdz_url,
        "poster_url": asset.poster_url,
        "error_message": asset.error_message,
        "updated_at": asset.updated_at.isoformat(),
    }


class GenerateProduct3DView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, product_id):
        product = get_object_or_404(Product.objects.select_related("vendor"), pk=product_id)
        vendor = getattr(request.user, "vendor_profile", None)
        if not request.user.is_staff and (vendor is None or vendor.pk != product.vendor_id):
            return Response({"detail": "You do not have permission to generate AR assets for this product."},
                            status=status.HTTP_403_FORBIDDEN)

        color = str(request.data.get("color") or "").strip()
        force = str(request.data.get("force", "")).lower() in ("1", "true", "yes")
        try:
            asset, started = create_meshy_asset(product, color=color, user=request.user, force=force)
        except ARConfigurationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except ARProviderError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            "message": "3D generation started." if started else "An existing generation or published model is available.",
            "asset": _asset_payload(asset),
        }, status=status.HTTP_202_ACCEPTED if started else status.HTTP_200_OK)


class Product3DStatusView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        product = get_object_or_404(Product, slug=slug, status=Product.Status.ACTIVE)
        assets = list(Product3DAsset.objects.filter(product=product).order_by("color"))
        for asset in assets:
            if asset.status in (Product3DAsset.Status.QUEUED, Product3DAsset.Status.PROCESSING):
                try:
                    sync_meshy_asset(asset)
                    asset.refresh_from_db()
                except (ARConfigurationError, ARProviderError) as exc:
                    # Meshy may have succeeded while publishing failed (for example,
                    # an asset could not be reduced below the publishing size limit).
                    # Mark that terminal processing failure instead of polling forever at 99%.
                    asset.status = Product3DAsset.Status.FAILED
                    asset.error_message = str(exc)
                    asset.save(update_fields=["status", "error_message", "updated_at"])
        states = [asset.status for asset in assets]
        if any(state in (Product3DAsset.Status.QUEUED, Product3DAsset.Status.PROCESSING) for state in states):
            overall = "processing"
        elif Product3DAsset.Status.SUCCEEDED in states:
            overall = "succeeded"
        elif Product3DAsset.Status.FAILED in states:
            overall = "failed"
        else:
            overall = "not_started"

        return Response({
            "product_id": product.id,
            "ar_generation_status": overall,
            "has_3d": bool(product.model_glb_url or any(a.model_glb_url for a in assets)),
            "assets": [_asset_payload(asset) for asset in assets],
        })
