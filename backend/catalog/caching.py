"""Anonymous-GET response caching for the public catalog endpoints.

* Only anonymous GET/HEAD requests are cached (no Authorization header, no
  session cookie), so personalised or staff responses are never shared.
* The cache key is the full absolute URI (host + query string) because image
  URLs in the payload are absolute.
* Invalidation is a version-key bump (see ``bump``) fired from model signals;
  with the default per-process LocMemCache another worker may serve a copy up
  to ``ttl`` seconds old. Set REDIS_URL to share one cache across workers.
"""
import functools
import hashlib

from django.core.cache import cache
from django.http import HttpResponse
from rest_framework.renderers import JSONRenderer

VERSION_KEY = "catalog:version"
CACHE_CONTROL = "public, max-age=30, stale-while-revalidate=60"


def _version():
    v = cache.get(VERSION_KEY)
    if v is None:
        v = 1
        cache.set(VERSION_KEY, v, None)
    return v


def bump(*_args, **_kwargs):
    """Invalidate every cached catalog response (signal receiver)."""
    try:
        cache.incr(VERSION_KEY)
    except ValueError:
        cache.set(VERSION_KEY, 2, None)


def _is_anonymous_get(request):
    if request.method not in ("GET", "HEAD"):
        return False
    if request.META.get("HTTP_AUTHORIZATION"):
        return False
    if request.COOKIES.get("sessionid"):
        return False
    user = getattr(request, "user", None)
    return not (user is not None and user.is_authenticated)


def _key(request, scope):
    raw = request.build_absolute_uri()
    return "catalog:%s:v%s:%s" % (scope, _version(), hashlib.md5(raw.encode()).hexdigest())


def _serve(request, scope, ttl, produce):
    # DRF wraps the Django request; ``_request`` is the underlying one.
    dj = getattr(request, "_request", request)
    if not _is_anonymous_get(dj):
        return produce()
    key = _key(dj, scope)
    hit = cache.get(key)
    if hit is not None:
        content, status = hit
        resp = HttpResponse(content, status=status, content_type="application/json")
        resp["X-Cache"] = "HIT"
        resp["Cache-Control"] = CACHE_CONTROL
        return resp
    resp = produce()
    if getattr(resp, "status_code", None) == 200 and hasattr(resp, "data"):
        try:
            # The view hasn't been finalised yet, so render the payload
            # ourselves with DRF's JSON encoder.
            cache.set(key, (JSONRenderer().render(resp.data), 200), ttl)
        except Exception:  # never let caching break a response
            pass
        resp["Cache-Control"] = CACHE_CONTROL
        resp["X-Cache"] = "MISS"
    return resp


def cached_public_view(scope, ttl=60):
    """Decorator for DRF function views (``@api_view`` outermost)."""
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(request, *args, **kwargs):
            return _serve(request, scope, ttl, lambda: fn(request, *args, **kwargs))
        return wrapper
    return deco


class PublicCacheMixin:
    """Caches ``list`` and ``retrieve`` of a read-only public viewset."""
    cache_scope = "api"
    cache_ttl = 60

    def list(self, request, *args, **kwargs):
        return _serve(request, self.cache_scope, self.cache_ttl,
                      lambda: super(PublicCacheMixin, self).list(request, *args, **kwargs))

    def retrieve(self, request, *args, **kwargs):
        return _serve(request, self.cache_scope, self.cache_ttl,
                      lambda: super(PublicCacheMixin, self).retrieve(request, *args, **kwargs))
