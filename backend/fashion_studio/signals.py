from django.db.models.signals import post_save
from django.dispatch import receiver

from catalog.models import Product, Product3DAsset
from .services import sync_product_ar_scenes


@receiver(post_save, sender=Product3DAsset)
def publish_completed_product_ar_asset(sender, instance, **kwargs):
    sync_product_ar_scenes(instance.product)


@receiver(post_save, sender=Product)
def sync_product_status_with_ar_scenes(sender, instance, **kwargs):
    sync_product_ar_scenes(instance)
