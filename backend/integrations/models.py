from django.db import models


class SiteBranding(models.Model):
    """Singleton storefront branding assets managed by platform administrators."""
    logo = models.ImageField(upload_to="site-branding/", blank=True, null=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Site branding"
        verbose_name_plural = "Site branding"

    def __str__(self):
        return "LarkTribe storefront branding"


class PaymentSettings(models.Model):
    """Singleton switches controlling which payment methods shoppers may use."""
    mpesa_enabled = models.BooleanField(default=True)
    card_enabled = models.BooleanField(default=False)
    cod_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Payment settings"
        verbose_name_plural = "Payment settings"

    def __str__(self):
        return "LarkTribe payment settings"

    @classmethod
    def current(cls):
        settings, _ = cls.objects.get_or_create(pk=1)
        return settings
