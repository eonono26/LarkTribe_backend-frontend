from django.utils.text import slugify

from catalog.models import Product3DAsset
from .models import ARScene


def sync_product_ar_scenes(product):
    """Publish AR scenes only from real, successfully generated product assets."""
    if product.status != product.Status.ACTIVE:
        ARScene.objects.filter(product_id=product.pk, slug__startswith=f"product-{product.pk}-").update(active=False)
        return 0

    published = 0
    assets = product.ar_assets.filter(
        status=Product3DAsset.Status.SUCCEEDED,
    ).exclude(model_glb_url="")

    for asset in assets:
        color_slug = slugify(asset.color) or "default"
        slug = f"product-{product.pk}-{color_slug}-{asset.pk}"[:160]
        marker = f"product-{product.pk}-{color_slug}-{asset.pk}"[:100]
        label = f" — {asset.color}" if asset.color else ""
        ARScene.objects.update_or_create(
            slug=slug,
            defaults={
                "title": f"{product.name}{label}"[:140],
                "description": (product.description or f"Explore {product.name} in 3D and AR.")[:500],
                "product_id": product.pk,
                "marker_code": marker,
                "model_url": asset.model_glb_url,
                "model_usdz_url": asset.model_usdz_url,
                "video_url": "",
                "poster_url": asset.poster_url,
                "cta_label": "Shop this product",
                "active": True,
            },
        )
        published += 1

    # Older products may have real GLB/USDZ URLs on Product instead of Product3DAsset.
    if not assets.exists() and product.model_glb_url:
        ARScene.objects.update_or_create(
            slug=f"product-{product.pk}-default",
            defaults={
                "title": product.name[:140],
                "description": (product.description or f"Explore {product.name} in 3D and AR.")[:500],
                "product_id": product.pk,
                "marker_code": f"product-{product.pk}-default",
                "model_url": product.model_glb_url,
                "model_usdz_url": product.model_usdz_url,
                "video_url": "",
                "poster_url": "",
                "cta_label": "Shop this product",
                "active": True,
            },
        )
        published += 1
    elif not assets.exists():
        ARScene.objects.filter(product_id=product.pk, slug__startswith=f"product-{product.pk}-").update(active=False)
    return published
