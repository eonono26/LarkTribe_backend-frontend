"""Transparent-background processing for uploaded product photos."""
from io import BytesIO
from pathlib import Path
from threading import Lock
from PIL import Image, ImageOps
from rembg import new_session, remove
_SESSION = None
_SESSION_LOCK = Lock()
def _session():
    global _SESSION
    if _SESSION is None:
        with _SESSION_LOCK:
            if _SESSION is None: _SESSION = new_session('u2net')
    return _SESSION
def remove_product_background(file_obj, original_name):
    """Return a PNG filename and bytes with the product isolated on alpha."""
    file_obj.seek(0); source = file_obj.read()
    if not source: raise ValueError('The uploaded product image is empty.')
    stem = Path(original_name).stem or 'product'
    try:
        with Image.open(BytesIO(source)) as current:
            current = ImageOps.exif_transpose(current)
            if current.mode in ('RGBA', 'LA') or 'transparency' in current.info:
                if current.convert('RGBA').getchannel('A').getextrema()[0] < 250:
                    out = BytesIO(); current.convert('RGBA').save(out, format='PNG', optimize=True)
                    return stem + '.png', out.getvalue()
    except Exception as exc:
        raise ValueError('Could not read the uploaded product image: ' + str(exc)) from exc
    try:
        cutout = remove(source, session=_session(), alpha_matting=False, post_process_mask=True)
        with Image.open(BytesIO(cutout)) as result:
            rgba = ImageOps.exif_transpose(result).convert('RGBA')
            output = BytesIO(); rgba.save(output, format='PNG', optimize=True)
        return stem + '.png', output.getvalue()
    except Exception as exc:
        raise RuntimeError('Product background removal failed: ' + str(exc)) from exc
