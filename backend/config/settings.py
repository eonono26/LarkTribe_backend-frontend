import os
from pathlib import Path
from datetime import timedelta
from decimal import Decimal

BASE_DIR = Path(__file__).resolve().parent.parent

# Minimal .env loader (no extra dependency): KEY=VALUE lines in backend/.env are
# loaded into the environment unless the variable is already set. Keeps M-Pesa
# keys out of the codebase and out of git.
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    for _line in _env_file.read_text().splitlines():
        _line = _line.strip()
        if not _line or _line.startswith("#") or "=" not in _line:
            continue
        _k, _v = _line.split("=", 1)
        os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-secret-key-change-in-production")
DEBUG = os.environ.get("DJANGO_DEBUG", "True") == "True"

allowed_hosts_env = os.environ.get("ALLOWED_HOSTS", "*")
ALLOWED_HOSTS = [h.strip() for h in allowed_hosts_env.split(",") if h.strip()] or ["*"]

csrf_trusted_env = os.environ.get("CSRF_TRUSTED_ORIGINS", "")
if csrf_trusted_env:
    CSRF_TRUSTED_ORIGINS = [o.strip() for o in csrf_trusted_env.split(",") if o.strip()]
else:
    CSRF_TRUSTED_ORIGINS = [
        "https://*.onrender.com",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    "django_filters",
    "accounts",
    "catalog",
    "vendors",
    "cart",
    "orders",
    "notifications",
    "promotions",
    "analytics",
    "ai_services",
    "localization",
    "delivery",
    "adminpanel",
    "integrations",
    "tryon",
    "fashion_studio",
]

MIDDLEWARE = [
    "django.middleware.gzip.GZipMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
]

try:
    import whitenoise  # noqa: F401
    MIDDLEWARE.append("whitenoise.middleware.WhiteNoiseMiddleware")
    STATICFILES_STORAGE = "whitenoise.storage.CompressedStaticFilesStorage"
except ImportError:
    pass

MIDDLEWARE.extend([
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
])

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATA_DIR = os.environ.get("DATA_DIR")
if DATA_DIR:
    data_path = Path(DATA_DIR)
    data_path.mkdir(parents=True, exist_ok=True)
    DEFAULT_DB_PATH = data_path / "db.sqlite3"
    DEFAULT_MEDIA_ROOT = data_path / "media"
    DEFAULT_MEDIA_ROOT.mkdir(parents=True, exist_ok=True)

    # If mounting a fresh persistent disk, copy the seed database and media if present
    repo_db = BASE_DIR / "db.sqlite3"
    if repo_db.exists() and not DEFAULT_DB_PATH.exists():
        import shutil
        shutil.copy2(repo_db, DEFAULT_DB_PATH)

    repo_media = BASE_DIR / "media"
    if repo_media.exists() and not any(DEFAULT_MEDIA_ROOT.iterdir()):
        import shutil
        shutil.copytree(repo_media, DEFAULT_MEDIA_ROOT, dirs_exist_ok=True)
else:
    DEFAULT_DB_PATH = BASE_DIR / "db.sqlite3"
    DEFAULT_MEDIA_ROOT = BASE_DIR / "media"

DB_ENGINE = os.environ.get("DB_ENGINE", "django.db.backends.sqlite3")

if DB_ENGINE == "django.db.backends.postgresql":
    DB_OPTIONS = {"sslmode": os.environ.get("DB_SSLMODE", "require")}
    if os.environ.get("DB_SSLROOTCERT"):
        DB_OPTIONS["sslrootcert"] = os.environ["DB_SSLROOTCERT"]

    DATABASES = {
        "default": {
            "ENGINE": DB_ENGINE,
            "NAME": os.environ["DB_NAME"],
            "USER": os.environ["DB_USER"],
            "PASSWORD": os.environ["DB_PASSWORD"],
            "HOST": os.environ["DB_HOST"],
            "PORT": os.environ.get("DB_PORT", "25060"),
            "CONN_MAX_AGE": int(os.environ.get("DB_CONN_MAX_AGE", "60")),
            "OPTIONS": DB_OPTIONS,
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": DB_ENGINE,
            "NAME": os.environ.get("DB_NAME", str(DEFAULT_DB_PATH)),
            "CONN_MAX_AGE": int(os.environ.get("DB_CONN_MAX_AGE", "60")),
        }
    }

if os.environ.get("REDIS_URL"):
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": os.environ["REDIS_URL"],
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "larktribe-default",
        }
    }

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Nairobi"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.environ.get("MEDIA_ROOT", DEFAULT_MEDIA_ROOT))
STATIC_ROOT = BASE_DIR / "staticfiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticatedOrReadOnly",),
    "DEFAULT_FILTER_BACKENDS": ("django_filters.rest_framework.DjangoFilterBackend",),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(days=1),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
}

CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

# Email notifications (console backend for local dev; swap EMAIL_BACKEND for
# SMTP/SES/SendGrid in production). Push notifications go through DeviceToken
# records in the notifications app (FCM/APNs sender to be wired up in prod).
EMAIL_BACKEND = os.environ.get("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "no-reply@duka.co.ke")

# Social login (Registration & Login: Email, Phone, Google, Apple)
GOOGLE_OAUTH_CLIENT_ID = os.environ.get("GOOGLE_OAUTH_CLIENT_ID", "")

# Elasticsearch/OpenSearch (optional — SmartSearchView falls back to Django ORM
# search + difflib typo-correction when this is not configured).
ELASTICSEARCH_URL = os.environ.get("ELASTICSEARCH_URL", "")

# M-Pesa Daraja (Lipa Na M-Pesa Online / STK Push) — Till (Buy Goods) setup.
#   MPESA_SHORTCODE  : the Store/Head-Office number the Daraja app is registered
#                      against; used to build the STK password with the passkey.
#   MPESA_TILL_NUMBER: the Till number customers actually pay (PartyB). If your
#                      shortcode IS the till, leave this empty.
#   MPESA_CALLBACK_BASE_URL: public https URL of this backend (e.g. your domain or
#                      an ngrok URL while testing). Safaricom posts results to
#                      <base>/api/orders/mpesa/callback/<MPESA_CALLBACK_TOKEN>/
MPESA_ENV = os.environ.get("MPESA_ENV", "sandbox")  # "sandbox" or "production"
MPESA_BASE_URL = os.environ.get("MPESA_BASE_URL", "")  # leave empty; only for local mocks
MPESA_CONSUMER_KEY = os.environ.get("MPESA_CONSUMER_KEY", "")
MPESA_CONSUMER_SECRET = os.environ.get("MPESA_CONSUMER_SECRET", "")
MPESA_SHORTCODE = os.environ.get("MPESA_SHORTCODE", "")
MPESA_TILL_NUMBER = os.environ.get("MPESA_TILL_NUMBER", "")
MPESA_PASSKEY = os.environ.get("MPESA_PASSKEY", "")
MPESA_TRANSACTION_TYPE = os.environ.get("MPESA_TRANSACTION_TYPE", "CustomerBuyGoodsOnline")
MPESA_CALLBACK_BASE_URL = os.environ.get("MPESA_CALLBACK_BASE_URL", "")
MPESA_CALLBACK_TOKEN = os.environ.get("MPESA_CALLBACK_TOKEN", "change-me-callback-token")
# Unpaid M-Pesa orders hold stock; the expire_unpaid_orders command releases them after this.
MPESA_ORDER_EXPIRY_MINUTES = int(os.environ.get("MPESA_ORDER_EXPIRY_MINUTES", "30"))


# Public integration configuration. Secret credentials remain server-side.
PUBLIC_SITE_URL = os.environ.get("PUBLIC_SITE_URL", "http://localhost:3000").rstrip("/")
META_PIXEL_ID = os.environ.get("META_PIXEL_ID", "")
TIKTOK_PIXEL_ID = os.environ.get("TIKTOK_PIXEL_ID", "")
WHATSAPP_BUSINESS_NUMBER = os.environ.get("WHATSAPP_BUSINESS_NUMBER", "")
WHATSAPP_CLOUD_API_TOKEN = os.environ.get("WHATSAPP_CLOUD_API_TOKEN", "")
WHATSAPP_PHONE_NUMBER_ID = os.environ.get("WHATSAPP_PHONE_NUMBER_ID", "")
WHATSAPP_API_VERSION = os.environ.get("WHATSAPP_API_VERSION", "v23.0")
WHATSAPP_ORDER_TEMPLATE = os.environ.get("WHATSAPP_ORDER_TEMPLATE", "larktribe_order_update")
WHATSAPP_TEMPLATE_LANGUAGE = os.environ.get("WHATSAPP_TEMPLATE_LANGUAGE", "en")
INSTAGRAM_URL = os.environ.get("INSTAGRAM_URL", "")
FACEBOOK_URL = os.environ.get("FACEBOOK_URL", "")
TIKTOK_URL = os.environ.get("TIKTOK_URL", "")
CATALOG_FEED_TOKEN = os.environ.get("CATALOG_FEED_TOKEN", "")

# Card payments: Stripe hosted Checkout; never expose the secret or webhook key.
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "")
STRIPE_PUBLISHABLE_KEY = os.environ.get("STRIPE_PUBLISHABLE_KEY", "")
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
STRIPE_CURRENCY = os.environ.get("STRIPE_CURRENCY", "kes").lower()
CARD_PAYMENT_PROVIDER = os.environ.get("CARD_PAYMENT_PROVIDER", "auto").strip().lower()
PAYSTACK_SECRET_KEY = os.environ.get("PAYSTACK_SECRET_KEY", "")
PAYSTACK_WEBHOOK_SECRET = os.environ.get("PAYSTACK_WEBHOOK_SECRET", "")
PAYSTACK_CURRENCY = os.environ.get("PAYSTACK_CURRENCY", "KES").upper()

# Consented location features. Coordinates are used transiently for distance;
# only a coarse city is stored in analytics.
GOOGLE_MAPS_API_KEY = os.environ.get("GOOGLE_MAPS_API_KEY", "")
STORE_LATITUDE = os.environ.get("STORE_LATITUDE", "")
STORE_LONGITUDE = os.environ.get("STORE_LONGITUDE", "")
STORE_CITY = os.environ.get("STORE_CITY", "Nairobi")
DELIVERY_BASE_FEE_KES = Decimal(os.environ.get("DELIVERY_BASE_FEE_KES", "250"))
DELIVERY_PER_KM_KES = Decimal(os.environ.get("DELIVERY_PER_KM_KES", "0"))
DELIVERY_FREE_THRESHOLD_KES = Decimal(os.environ.get("DELIVERY_FREE_THRESHOLD_KES", "5000"))
DELIVERY_ETA_BASE = os.environ.get("DELIVERY_ETA_BASE", "2–4 business days")
PICKUP_POINT_NAME = os.environ.get("PICKUP_POINT_NAME", "")
PICKUP_POINT_ADDRESS = os.environ.get("PICKUP_POINT_ADDRESS", "")
PICKUP_POINT_CITY = os.environ.get("PICKUP_POINT_CITY", "")
PICKUP_POINT_LATITUDE = os.environ.get("PICKUP_POINT_LATITUDE", "")
PICKUP_POINT_LONGITUDE = os.environ.get("PICKUP_POINT_LONGITUDE", "")
PICKUP_POINT_OPENING_HOURS = os.environ.get("PICKUP_POINT_OPENING_HOURS", "")

# FASHN virtual try-on is enabled only when its server-side API key is set.
FASHN_API_KEY = os.environ.get("FASHN_API_KEY", "")
FASHN_MODEL = os.environ.get("FASHN_MODEL", "tryon-v1.6")
# Experimental multi-item outfit try-on is opt-in to protect provider credits.
FASHN_AGENT_ENABLED = os.environ.get("FASHN_AGENT_ENABLED", "False").lower() in ("1", "true", "yes")
FASHN_WEBHOOK_SECRET = os.environ.get("FASHN_WEBHOOK_SECRET", "")
FASHN_WEBHOOK_URL = os.environ.get("FASHN_WEBHOOK_URL", "https://api.larktribe.com/api/fashion-studio/outfit-tryon/webhook/")

# Optional LLM fallback for the storefront assistant (server-side key only).
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_MAX_DAILY_CALLS = int(os.environ.get("GEMINI_MAX_DAILY_CALLS", "100"))

# Production HTTPS security (Nginx reverse proxy)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = not DEBUG

SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"

# Enable HSTS after HTTPS has been established
SECURE_HSTS_SECONDS = 31536000 if not DEBUG else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False
