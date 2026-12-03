from django.apps import AppConfig


class FashionStudioConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "fashion_studio"
    verbose_name = "LarkTribe Fashion Studio"

    def ready(self):
        from . import signals  # noqa: F401
