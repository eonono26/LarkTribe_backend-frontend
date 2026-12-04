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
MAX_GLB_BYTES = 300 * 1024 * 1024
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



def _optimize_glb(source_path, output_path, max_texture_dimension):
    """Downscale embedded GLB textures while preserving geometry and PBR maps."""
    import io
    import json
    import struct
    from PIL import Image

    raw_file = Path(source_path).read_bytes()
    if len(raw_file) < 20:
        return False
    magic, version, declared_length = struct.unpack_from("<4sII", raw_file, 0)
    if magic != b"glTF" or version != 2 or declared_length > len(raw_file):
        return False

    chunks = []
    offset = 12
    while offset + 8 <= declared_length:
        chunk_length, chunk_type = struct.unpack_from("<II", raw_file, offset)
        offset += 8
        chunk_data = raw_file[offset:offset + chunk_length]
        if len(chunk_data) != chunk_length:
            return False
        chunks.append((chunk_type, chunk_data))
        offset += chunk_length

    json_index = next((i for i, item in enumerate(chunks) if item[0] == 0x4E4F534A), None)
    bin_index = next((i for i, item in enumerate(chunks) if item[0] == 0x004E4942), None)
    if json_index is None or bin_index is None:
        return False

    try:
        document = json.loads(chunks[json_index][1].rstrip(b" \t\r\n\0").decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return False

    binary = chunks[bin_index][1]
    views = document.get("bufferViews") or []
    replacements = {}
    for image in document.get("images") or []:
        view_index = image.get("bufferView")
        if not isinstance(view_index, int) or view_index < 0 or view_index >= len(views):
            continue
        view = views[view_index]
        if view.get("buffer", 0) != 0:
            continue
        start = int(view.get("byteOffset", 0))
        length = int(view.get("byteLength", 0))
        if start < 0 or length <= 0 or start + length > len(binary):
            continue
        mime = image.get("mimeType", "")
        if mime not in ("image/png", "image/jpeg"):
            continue
        try:
            with Image.open(io.BytesIO(binary[start:start + length])) as source_image:
                source_image.load()
                if max(source_image.size) <= max_texture_dimension:
                    continue
                resized = source_image.copy()
                resized.thumbnail(
                    (max_texture_dimension, max_texture_dimension),
                    Image.Resampling.LANCZOS,
                )
                output = io.BytesIO()
                if mime == "image/jpeg":
                    if resized.mode not in ("RGB", "L"):
                        resized = resized.convert("RGB")
                    resized.save(output, format="JPEG", quality=84, optimize=True, progressive=True)
                else:
                    resized.save(output, format="PNG", optimize=True, compress_level=9)
                encoded = output.getvalue()
                if encoded and len(encoded) < length:
                    replacements[view_index] = encoded
        except Exception:
            continue

    if not replacements:
        return False

    # Rebuild the binary buffer in original order, updating image bufferView offsets.
    ordered_views = []
    for index, view in enumerate(views):
        if view.get("buffer", 0) != 0:
            continue
        start = int(view.get("byteOffset", 0))
        length = int(view.get("byteLength", 0))
        if start >= 0 and length >= 0 and start + length <= len(binary):
            ordered_views.append((start, start + length, index))
    ordered_views.sort()

    rebuilt = bytearray()
    cursor = 0
    for start, end, index in ordered_views:
        if start < cursor:
            # Overlapping bufferViews are unusual; leave this model untouched rather than corrupt it.
            return False
        rebuilt.extend(binary[cursor:start])
        views[index]["byteOffset"] = len(rebuilt)
        replacement = replacements.get(index)
        if replacement is None:
            rebuilt.extend(binary[start:end])
        else:
            rebuilt.extend(replacement)
            views[index]["byteLength"] = len(replacement)
        cursor = end
    rebuilt.extend(binary[cursor:])
    if not rebuilt:
        return False

    buffers = document.get("buffers") or []
    if buffers:
        buffers[0]["byteLength"] = len(rebuilt)

    new_chunks = []
    for index, (chunk_type, chunk_data) in enumerate(chunks):
        if index == json_index:
            encoded_json = json.dumps(document, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
            encoded_json += b" " * ((-len(encoded_json)) % 4)
            new_chunks.append((chunk_type, encoded_json))
        elif index == bin_index:
            encoded_bin = bytes(rebuilt)
            encoded_bin += b"\0" * ((-len(encoded_bin)) % 4)
            new_chunks.append((chunk_type, encoded_bin))
        else:
            new_chunks.append((chunk_type, chunk_data))

    body = bytearray()
    for chunk_type, chunk_data in new_chunks:
        body.extend(struct.pack("<II", len(chunk_data), chunk_type))
        body.extend(chunk_data)
    total_length = 12 + len(body)
    Path(output_path).write_bytes(struct.pack("<4sII", b"glTF", 2, total_length) + body)
    return True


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
            download_limit = max_bytes * 10 if content_type == "model/gltf-binary" else max_bytes
            for chunk in response.iter_content(chunk_size=1024 * 1024):
                if not chunk:
                    continue
                size += len(chunk)
                if size > download_limit:
                    raise ARProviderError(
                        f"Generated asset is larger than the safe processing limit of {download_limit // (1024 * 1024)} MB."
                    )
                output.write(chunk)
            output.flush()
            os.fsync(output.fileno())

        if size == 0:
            raise ARProviderError("Meshy returned an empty 3D asset.")

        if size > max_bytes and content_type == "model/gltf-binary":
            # Keep the untouched Meshy output outside the public media directory for recovery.
            archive_root = Path(settings.MEDIA_ROOT).resolve().parent / "ar-originals"
            archive_path = (archive_root / key).resolve()
            archive_path.parent.mkdir(parents=True, exist_ok=True)
            if not archive_path.exists():
                import shutil
                shutil.copy2(temporary_path, archive_path)

            # Reduce embedded textures in stages; geometry and garment shape remain intact.
            for dimension in (2048, 1536, 1024):
                optimized_path = temporary_path.with_name(
                    temporary_path.stem + f".{dimension}.glb"
                )
                try:
                    if _optimize_glb(temporary_path, optimized_path, dimension):
                        if optimized_path.stat().st_size < temporary_path.stat().st_size:
                            os.replace(optimized_path, temporary_path)
                        else:
                            optimized_path.unlink(missing_ok=True)
                finally:
                    if optimized_path.exists():
                        optimized_path.unlink(missing_ok=True)
                size = temporary_path.stat().st_size
                if size <= max_bytes:
                    break

            if size > max_bytes:
                raise ARProviderError(
                    f"The generated model is still {size / (1024 * 1024):.1f} MB after texture optimization; "
                    f"the publishing limit is {max_bytes // (1024 * 1024)} MB. "
                    "The original model has been retained for a higher-quality processing pass."
                )

        if size > max_bytes:
            raise ARProviderError(
                f"Generated asset exceeds the {max_bytes // (1024 * 1024)} MB publishing limit."
            )
        # NamedTemporaryFile creates mode 0600. Nginx serves this media from a
        # separate container, so make published assets world-readable before
        # the atomic rename (the parent media directories are traversable).
        os.chmod(temporary_path, 0o644)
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
