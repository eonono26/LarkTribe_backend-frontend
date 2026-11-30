from django.db.models.signals import post_delete, post_save

from .caching import bump


def connect():
    from promotions.models import Campaign
    from .models import (
        AgeGroup, AgeGroupMedia, Brand, BrandMedia, Category, CategoryMedia,
        Department, DepartmentMedia, Product, ProductImage, ProductVariant,
    )
    for model in (Product, ProductImage, ProductVariant, Category, CategoryMedia,
                  Department, DepartmentMedia, Brand, BrandMedia, AgeGroup,
                  AgeGroupMedia, Campaign):
        post_save.connect(bump, sender=model, weak=False,
                          dispatch_uid=f"catalog_bump_save_{model.__name__}")
        post_delete.connect(bump, sender=model, weak=False,
                            dispatch_uid=f"catalog_bump_del_{model.__name__}")
