"""Meshy generation and durable DigitalOcean Spaces publishing for product AR assets."""
import base64
import mimetypes
import os
import re
from urllib.parse import urlparse

import requests
from django.db import transaction
from django.utils.text import slugify

from .models import Product3DAsset


MESHY_BASE = "https://api.meshy.ai/openapi/v1"
MAX_GLB_BYTES = 40 * 1024 * 1024
MAX_USDZ_BYTES = 100 * 1024 * 1024
TIMEOUT = (15, 180)


class ARConfigurationError(Exception):
    pass


class ARProviderError(Exception):
    pass


def _meshy_headers():
    key = os.environ.get("MESHY_API_KEY", "").strip()
    if not key:
        raise ARConfigurationError("MESHY_API_KEY is not configured on the backend.")
    return {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}


def _image_data_uri(image):
    image.open("rb")
    try:
        raw = image.read()
    finally:
        image.close()
    mime, _ = mimetypes.guess_type(image.name)
    if mime not in ("image/jpeg", "image/png", "image/webp"):
        raise ARProviderError("AR source photos must be JPG, PNG or WebP.")
    if len(raw) > 20 * 1024 * 1024:
        raise ARProviderError("An AR source photo exceeds Meshy's 20 MB limit.")
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def _source_images(product, color):
    images = list(product.images.filter(color__iexact=color).order_by("-is_primary", "order", "id"))
    if not images and color:
        raise ARProviderError(
            f"No photos are assigned to the {color} colour. Upload front and back photos for this colour first."
        )
    if not images:
        images = list(product.images.filter(color="").order_by("-is_primary", "order", "id"))
    if not images:
        raise ARProviderError("Upload product photos before generating a 3D model.")
    # Put the front image first, then use distinct views from the same colour.
    images.sort(key=lambda item: (
        0 if item.view == "front" else 1 if item.view == "back" else 2 if item.view == "side" else 3,
        not item.is_primary, item.order, item.id
    ))
    selected = images[:4]
    if not any(item.view == "front" for item in selected):
        raise ARProviderError("A front-view product photo is required for 3D generation.")
    return [_image_data_uri(item.image) for item in selected]


def create_meshy_asset(product, color="", user=None, force=False):
    color = (color or "").strip()
    headers = _meshy_headers()
    existing = Product3DAsset.objects.filter(product=product, color__iexact=color).first()
    if existing and existing.status in (Product3DAsset.Status.QUEUED, Product3DAsset.Status.PROCESSING):
        if not force:
            return existing, False
    if existing and existing.status == Product3DAsset.Status.SUCCEEDED and not force:
        return existing, False

    payload = {
        "image_urls": _source_images(product, color),
        "ai_model": "meshy-7.1",
        "geometry_resolution": "standard",
        "should_texture": True,
        "enable_pbr": True,
        "target_formats": ["glb", "usdz"],
        "multi_view_thumbnails": True,
        "image_enhancement": False,
    }
    try:
        response = requests.post(
            f"{MESHY_BASE}/multi-image-to-3d",
            headers=headers, json=payload, timeout=TIMEOUT,
        )
        response.raise_for_status()
        task_id = (response.json() or {}).get("result")
        if not task_id:
            raise ARProviderError("Meshy did not return a generation task ID.")
    except requests.RequestException as exc:
        detail = getattr(getattr(exc, "response", None), "text", "")[:500]
        raise ARProviderError(f"Meshy could not start the 3D task. {detail or str(exc)}") from exc

    defaults = {
        "provider": "meshy", "provider_task_id": task_id,
        "status": Product3DAsset.Status.QUEUED, "progress": 0,
        "model_glb_url": "", "model_usdz_url": "", "poster_url": "",
        "error_message": "", "created_by": user,
    }
    if existing:
        for field, value in defaults.items():
            setattr(existing, field, value)
        existing.color = color or existing.color
        existing.save()
        asset = existing
    else:
        asset = Product3DAsset.objects.create(product=product, color=color, **defaults)
    return asset, True


def _r2_client():
    required = (
        "AR_STORAGE_ENDPOINT_URL", "AR_STORAGE_BUCKET_NAME",
        "AR_STORAGE_ACCESS_KEY_ID", "AR_STORAGE_SECRET_ACCESS_KEY",
        "AR_STORAGE_PUBLIC_BASE_URL",
    )
    missing = [key for key in required if not os.environ.get(key, "").strip()]
    if missing:
        raise ARConfigurationError(
            "AR storage is not fully configured. Missing backend environment variables: "
            + ", ".join(missing)
        )
    try:
        import boto3
        from botocore.config import Config
    except ImportError as exc:
        raise ARConfigurationError("boto3 is missing; install backend requirements before enabling AR publishing.") from exc

    bucket = os.environ["AR_STORAGE_BUCKET_NAME"]
    endpoint = os.environ["AR_STORAGE_ENDPOINT_URL"].rstrip("/")
    if endpoint.endswith("/" + bucket):
        endpoint = endpoint[:-(len(bucket) + 1)]
    parsed_endpoint = urlparse(endpoint)
    if parsed_endpoint.scheme != "https" or not (parsed_endpoint.hostname or "").endswith(".digitaloceanspaces.com"):
        raise ARConfigurationError(
            "AR_STORAGE_ENDPOINT_URL must be the HTTPS endpoint of your DigitalOcean Spaces region, "
            "for example https://nyc3.digitaloceanspaces.com."
        )
    region = os.environ.get("AR_STORAGE_REGION_NAME", "").strip()
    if not region or region.lower() == "auto":
        raise ARConfigurationError(
            "Set AR_STORAGE_REGION_NAME to your DigitalOcean Spaces region, e.g. nyc3, sfo3, ams3 or sgp1."
        )
    try:
        client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=os.environ["AR_STORAGE_ACCESS_KEY_ID"],
            aws_secret_access_key=os.environ["AR_STORAGE_SECRET_ACCESS_KEY"],
            region_name=region,
            config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}),
        )
    except Exception as exc:
        raise ARConfigurationError(f"Could not initialise DigitalOcean Spaces storage: {exc}") from exc
    return client, bucket, os.environ["AR_STORAGE_PUBLIC_BASE_URL"].rstrip("/")


def _publish_url(source_url, key, content_type, max_bytes):
    if not source_url:
        return ""
    client, bucket, public_base = _r2_client()
    try:
        response = requests.get(source_url, stream=True, timeout=TIMEOUT)
        response.raise_for_status()
        chunks = []
        size = 0
        for chunk in response.iter_content(chunk_size=1024 * 1024):
            if not chunk:
                continue
            size += len(chunk)
            if size > max_bytes:
                raise ARProviderError(f"Generated asset exceeds the {max_bytes // (1024 * 1024)} MB publishing limit.")
            chunks.append(chunk)
        body = b"".join(chunks)
        if not body:
            raise ARProviderError("Meshy returned an empty 3D asset.")
        try:
            client.put_object(
                Bucket=bucket, Key=key, Body=body, ContentType=content_type,
                CacheControl="public, max-age=31536000, immutable",
            )
        except Exception as exc:
            raise ARProviderError(f"Could not upload the generated asset to DigitalOcean Spaces: {exc}") from exc
        return f"{public_base}/{key}"
    except requests.RequestException as exc:
        raise ARProviderError(f"Could not download the generated asset: {exc}") from exc


def sync_meshy_asset(asset):
    if not asset.provider_task_id or asset.status in (Product3DAsset.Status.SUCCEEDED, Product3DAsset.Status.FAILED):
        return asset

    try:
        response = requests.get(
            f"{MESHY_BASE}/multi-image-to-3d/{asset.provider_task_id}",
            headers=_meshy_headers(), timeout=TIMEOUT,
        )
        response.raise_for_status()
        task = response.json() or {}
    except requests.RequestException as exc:
        raise ARProviderError(f"Could not check Meshy task status: {exc}") from exc

    state = str(task.get("status", "")).upper()
    asset.progress = max(0, min(100, int(task.get("progress") or 0)))
    if state in ("PENDING", "IN_PROGRESS", "PROCESSING"):
        asset.status = Product3DAsset.Status.PROCESSING
        asset.save(update_fields=["progress", "status", "updated_at"])
        return asset
    if state in ("FAILED", "CANCELED", "CANCELLED"):
        error = task.get("task_error") or {}
        asset.status = Product3DAsset.Status.FAILED
        asset.error_message = (error.get("message") if isinstance(error, dict) else str(error)) or "Meshy generation failed."
        asset.save(update_fields=["progress", "status", "error_message", "updated_at"])
        return asset
    if state != "SUCCEEDED":
        asset.status = Product3DAsset.Status.PROCESSING
        asset.save(update_fields=["progress", "status", "updated_at"])
        return asset

    urls = task.get("model_urls") or {}
    if not urls.get("glb"):
        raise ARProviderError("Meshy completed without a GLB model.")
    colour_key = slugify(asset.color) or "default"
    prefix = f"products/3d/{asset.product_id}/{colour_key}"
    glb = _publish_url(urls.get("glb"), f"{prefix}/model.glb", "model/gltf-binary", MAX_GLB_BYTES)
    usdz = _publish_url(urls.get("usdz"), f"{prefix}/model.usdz", "model/vnd.usdz+zip", MAX_USDZ_BYTES)
    poster = _publish_url(task.get("thumbnail_url"), f"{prefix}/poster.png", "image/png", 8 * 1024 * 1024)

    with transaction.atomic():
        asset.model_glb_url = glb
        asset.model_usdz_url = usdz
        asset.poster_url = poster
        asset.status = Product3DAsset.Status.SUCCEEDED
        asset.progress = 100
        asset.error_message = ""
        asset.save()
        product = asset.product
        update_fields = ["updated_at"]
        if not product.model_glb_url:
            product.model_glb_url = glb
            product.model_usdz_url = usdz
            update_fields.extend(["model_glb_url", "model_usdz_url"])
        # Bump the product timestamp so storefront caches refresh when a new
        # colour model is published, even when the legacy default model exists.
        product.save(update_fields=update_fields)
    return asset
