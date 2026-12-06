"""
Seed the Lakkids-inspired Kids category tree.

Creates/updates Kids > Boys and Kids > Girls and their collection categories.
Safe to run repeatedly. It does not delete categories, move products, create demo
products, or alter existing product/brand records.
"""

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from catalog.models import Category, Department


KIDS_TAXONOMY = {
    "Boys": [
        "Pijama",
        "Jacket",
        "Kaftan",
        "Pants",
        "Set",
        "Shorts",
        "Swimming Wear",
        "Tops",
        "Bags",
        "Socks",
        "Accessories",
    ],
    "Girls": [
        "Pijama",
        "Dress",
        "Jacket",
        "Kaftan",
        "Pants",
        "Set",
        "Shorts",
        "Skirts",
        "Soiree",
        "Swimming Wear",
        "Tops",
        "Accessories",
        "Socks",
        "Bags",
    ],
}


class Command(BaseCommand):
    help = (
        "Seed Kids > Boys/Girls categories using the Lakkids collection "
        "structure. Idempotent and safe for production data."
    )

    @transaction.atomic
    def handle(self, *args, **options):
        department, _ = Department.objects.get_or_create(
            slug="kids",
            defaults={"name": "Kids", "order": 1, "is_active": True},
        )
        if not department.is_active:
            department.is_active = True
            department.save(update_fields=["is_active"])

        total = 0
        for parent_order, (parent_name, children) in enumerate(KIDS_TAXONOMY.items()):
            parent_slug = f"kids-{slugify(parent_name)}"
            parent, _ = Category.objects.update_or_create(
                slug=parent_slug,
                defaults={
                    "department": department,
                    "parent": None,
                    "name": parent_name,
                    "order": parent_order,
                    "is_active": True,
                },
            )
            self.stdout.write(f"Kids > {parent_name}")
            for order, name in enumerate(children):
                slug = f"{parent_slug}-{slugify(name)}"
                Category.objects.update_or_create(
                    slug=slug,
                    defaults={
                        "department": department,
                        "parent": parent,
                        "name": name,
                        "order": order,
                        "is_active": True,
                    },
                )
                total += 1
                self.stdout.write(f"  - {name}")

        self.stdout.write(self.style.SUCCESS(
            f"Kids taxonomy ready: {len(KIDS_TAXONOMY)} parent categories, "
            f"{total} child categories. Existing products and orders were not changed."
        ))
