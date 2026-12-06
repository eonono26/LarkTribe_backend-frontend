"""Seed the complete Baby, Women and Men storefront category trees.

Safe to rerun: updates matching categories and creates missing ones without
deleting categories or changing product assignments. Kids > Boys/Girls remains
managed by seed_lakkids_categories.
"""
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from catalog.models import Category, Department


TAXONOMY = {
    "Baby": {
        "Clothing": [
            "Rompers & Sleepsuits", "Bodysuits", "Tops", "Trousers",
            "Dresses", "Sets", "Pyjamas", "Jackets & Coats",
            "Knitwear", "Swimwear",
        ],
        "Shoes": ["Pre-Walkers", "Baby Sneakers", "Sandals", "Booties"],
        "Accessories": [
            "Hats & Caps", "Socks & Tights", "Bibs", "Baby Bags",
            "Hair Accessories",
        ],
        "Nursery & Essentials": [
            "Blankets & Swaddles", "Muslin Cloths", "Towels",
            "Bedding", "Changing Essentials",
        ],
    },
    "Women": {
        "Clothing": [
            "Dresses", "Tops & Shirts", "T-Shirts", "Jeans", "Trousers",
            "Skirts", "Shorts", "Co-ord Sets", "Jumpsuits & Playsuits",
            "Jackets & Coats", "Knitwear", "Activewear",
            "Lingerie & Sleepwear", "Swimwear",
        ],
        "Shoes": [
            "Flats", "Heels", "Sneakers", "Sandals", "Boots",
        ],
        "Bags & Accessories": [
            "Handbags", "Shoulder Bags", "Crossbody Bags", "Wallets",
            "Jewellery", "Scarves", "Sunglasses", "Belts", "Hats",
        ],
        "Beauty": ["Skincare", "Makeup", "Fragrance", "Hair Care"],
    },
    "Men": {
        "Clothing": [
            "T-Shirts", "Shirts", "Polos", "Jeans", "Trousers", "Shorts",
            "Suits & Blazers", "Tracksuits", "Hoodies & Sweatshirts",
            "Jackets & Coats", "Knitwear", "Activewear", "Underwear",
            "Sleepwear", "Swimwear",
        ],
        "Shoes": [
            "Sneakers", "Formal Shoes", "Loafers", "Sandals", "Boots",
        ],
        "Bags & Accessories": [
            "Bags", "Backpacks", "Wallets", "Watches", "Belts",
            "Sunglasses", "Caps & Hats", "Ties",
        ],
        "Grooming": ["Skincare", "Fragrance", "Hair Care", "Shaving"],
    },
}


class Command(BaseCommand):
    help = "Create or update the Baby, Women and Men storefront category trees."

    @transaction.atomic
    def handle(self, *args, **options):
        created = 0
        updated = 0
        for department_order, (department_name, groups) in enumerate(TAXONOMY.items()):
            department_slug = slugify(department_name)
            department, _ = Department.objects.update_or_create(
                slug=department_slug,
                defaults={
                    "name": department_name,
                    "order": department_order * 10,
                    "is_active": True,
                },
            )
            self.stdout.write(f"{department.name}")
            for group_order, (group_name, leaves) in enumerate(groups.items()):
                group_slug = slugify(f"{group_name}-{department_slug}")
                group, was_created = Category.objects.update_or_create(
                    slug=group_slug,
                    defaults={
                        "department": department,
                        "parent": None,
                        "name": group_name,
                        "order": group_order,
                        "is_active": True,
                    },
                )
                created += int(was_created)
                updated += int(not was_created)
                for leaf_order, leaf_name in enumerate(leaves):
                    leaf_slug = slugify(f"{leaf_name}-{group_name}-{department_slug}")
                    _, was_created = Category.objects.update_or_create(
                        slug=leaf_slug,
                        defaults={
                            "department": department,
                            "parent": group,
                            "name": leaf_name,
                            "order": leaf_order,
                            "is_active": True,
                        },
                    )
                    created += int(was_created)
                    updated += int(not was_created)
        self.stdout.write(self.style.SUCCESS(
            f"Category tree ready. Created {created}; updated {updated}. "
            "No products or existing category records were deleted or reassigned."
        ))
