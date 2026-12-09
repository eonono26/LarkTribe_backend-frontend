"""Remove backgrounds from product photos already in the catalogue."""
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from catalog.image_processing import remove_product_background
from catalog.models import ProductImage

class Command(BaseCommand):
    help = "Convert existing product photos to transparent PNGs."
    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=0)
        parser.add_argument("--dry-run", action="store_true")
    def handle(self, *args, **options):
        qs = ProductImage.objects.filter(background_removed=False).exclude(image="").order_by("id")
        if options["limit"]: qs = qs[:options["limit"]]
        total = qs.count(); done = 0; failed = 0
        self.stdout.write(f"Found {total} product photos to process.")
        for photo in qs.iterator():
            old_name = photo.image.name
            try:
                with photo.image.open("rb") as source:
                    new_name, output = remove_product_background(source, old_name)
                if not options['dry_run']:
                    storage = photo.image.storage
                    photo.image.save(new_name, ContentFile(output), save=False)
                    photo.background_removed = True
                    photo.save(update_fields=["image", "background_removed"])
                    if old_name != photo.image.name: storage.delete(old_name)
                done += 1
                self.stdout.write(f"Processed product image #{photo.pk}")
            except Exception as exc:
                failed += 1
                self.stderr.write(self.style.ERROR(f"Failed image #{photo.pk}: {exc}"))
        self.stdout.write(self.style.SUCCESS(f"Finished: {done} processed, {failed} failed."))
