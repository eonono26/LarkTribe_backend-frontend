"""Meshy generation and persistent local-filesystem publishing for product AR assets."""
import base64
import mimetypes
import os
import tempfile
from pathlib import Path
import re

import requests
from django.conf import settings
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


def _publish_url(source_url, key, content_type, max_bytes):
    """Download a generated asset into persistent MEDIA_ROOT and return its public URL."""
    if not source_url:
        return ""

    media_root = Path(settings.MEDIA_ROOT).resolve()
    relative_key = Path("ar") / key
    destination = (media_root / relative_key).resolve()
    if not destination.is_relative_to(media_root):
        raise ARConfigurationError("Invalid local AR asset path.")

    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        response = requests.get(source_url, stream=True, timeout=TIMEOUT)
        response.raise_for_status()
        size = 0
        with tempfile.NamedTemporaryFile(
            mode="wb", dir=destination.parent, prefix=".ar-upload-", suffix=".part",
            delete=False,
        ) as output:
            temporary_path = Path(output.name)
            for chunk in response.iter_content(chunk_size=1024 * 1024):
                if not chunk:
                    continue
                size += len(chunk)
                if size > max_bytes:
                    raise ARProviderError(
                        f"Generated asset exceeds the {max_bytes // (1024 * 1024)} MB publishing limit."
                    )
                output.write(chunk)
            output.flush()
            os.fsync(output.fileno())

        if size == 0:
            raise ARProviderError("Meshy returned an empty 3D asset.")
        os.replace(temporary_path, destination)
        temporary_path = None
    except requests.RequestException as exc:
        raise ARProviderError(f"Could not download the generated asset: {exc}") from exc
    except OSError as exc:
        raise ARProviderError(f"Could not save the generated asset to persistent media storage: {exc}") from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink(missing_ok=True)

    public_base = os.environ.get("PUBLIC_BACKEND_URL", "https://api.larktribe.com").rstrip("/")
    media_url = "/" + str(settings.MEDIA_URL).strip("/") + "/"
    return f"{public_base}{media_url}{relative_key.as_posix()}"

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
