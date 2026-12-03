from django.core.management.base import BaseCommand
from catalog.models import Product
from fashion_studio.services import sync_product_ar_scenes


class Command(BaseCommand):
    help = "Publish live AR scenes from existing successful product GLB/USDZ assets."

    def handle(self, *args, **options):
        products = Product.objects.filter(status=Product.Status.ACTIVE).prefetch_related("ar_assets")
        created_or_updated = 0
        for product in products.iterator(chunk_size=100):
            created_or_updated += sync_product_ar_scenes(product)
        self.stdout.write(self.style.SUCCESS(
            f"Published or refreshed {created_or_updated} AR scenes from real product 3D assets."
        ))
