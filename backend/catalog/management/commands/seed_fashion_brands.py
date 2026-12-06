"""
Seed a curated set of established fashion and sportswear brands.

Safe to run repeatedly. Existing brand records, logos, descriptions and product
assignments are preserved; official website URLs are filled only when blank.
"""

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from catalog.models import Brand


BRANDS = [
    ("adidas", "https://www.adidas.com/"),
    ("Nike", "https://www.nike.com/"),
    ("PUMA", "https://www.puma.com/"),
    ("Reebok", "https://www.reebok.com/"),
    ("New Balance", "https://www.newbalance.com/"),
    ("ASICS", "https://www.asics.com/"),
    ("Under Armour", "https://www.underarmour.com/"),
    ("Skechers", "https://www.skechers.com/"),
    ("Converse", "https://www.converse.com/"),
    ("Vans", "https://www.vans.com/"),
    ("Levi's", "https://www.levi.com/"),
    ("Zara", "https://www.zara.com/"),
    ("H&M", "https://www2.hm.com/"),
    ("Mango", "https://shop.mango.com/"),
    ("UNIQLO", "https://www.uniqlo.com/"),
    ("Calvin Klein", "https://www.calvinklein.com/"),
    ("Tommy Hilfiger", "https://www.tommy.com/"),
    ("Ralph Lauren", "https://www.ralphlauren.com/"),
    ("Lacoste", "https://www.lacoste.com/"),
    ("Guess", "https://www.guess.com/"),
    ("Gap", "https://www.gap.com/"),
    ("Hugo Boss", "https://www.hugoboss.com/"),
    ("The North Face", "https://www.thenorthface.com/"),
    ("Timberland", "https://www.timberland.com/"),
    ("Crocs", "https://www.crocs.com/"),
]


class Command(BaseCommand):
    help = "Seed established fashion and sportswear brands without overwriting existing brand data."

    @transaction.atomic
    def handle(self, *args, **options):
        created_count = 0
        updated_count = 0

        for name, website in BRANDS:
            slug = slugify(name)
            brand = Brand.objects.filter(slug=slug).first()

            if brand is None:
                brand = Brand.objects.filter(name__iexact=name).first()

            if brand is None:
                Brand.objects.create(
                    name=name,
                    slug=slug,
                    website=website,
                    is_active=True,
                )
                created_count += 1
                self.stdout.write(f"Created: {name}")
                continue

            changed_fields = []
            if not brand.website:
                brand.website = website
                changed_fields.append("website")
            if not brand.is_active:
                brand.is_active = True
                changed_fields.append("is_active")
            if changed_fields:
                brand.save(update_fields=changed_fields + ["updated_at"])
                updated_count += 1
            self.stdout.write(f"Kept existing brand: {brand.name}")

        self.stdout.write(self.style.SUCCESS(
            f"Brand seed complete: {created_count} created, "
            f"{updated_count} updated, {len(BRANDS)} checked. "
            "Existing logos, descriptions and product assignments were preserved."
        ))
