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
