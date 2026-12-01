from django.core.management.base import BaseCommand

from catalog.ar_services import ARConfigurationError, ARProviderError, sync_meshy_asset
from catalog.models import Product3DAsset


class Command(BaseCommand):
    help = "Poll pending Meshy jobs and save completed product AR models to persistent local media storage."

    def handle(self, *args, **options):
        pending = Product3DAsset.objects.filter(
            status__in=[Product3DAsset.Status.QUEUED, Product3DAsset.Status.PROCESSING]
        ).select_related("product")
        total = pending.count()
        self.stdout.write(f"Checking {total} pending product 3D/AR task(s).")
        succeeded = failed = still_running = errors = 0

        for asset in pending.iterator():
            try:
                sync_meshy_asset(asset)
                asset.refresh_from_db()
                if asset.status == Product3DAsset.Status.SUCCEEDED:
                    succeeded += 1
                    self.stdout.write(self.style.SUCCESS(
                        f"Published product {asset.product_id} [{asset.color or 'default'}]."
                    ))
                elif asset.status == Product3DAsset.Status.FAILED:
                    failed += 1
                    self.stderr.write(self.style.ERROR(
                        f"Meshy failed for product {asset.product_id} [{asset.color}]: {asset.error_message}"
                    ))
                else:
                    still_running += 1
            except (ARConfigurationError, ARProviderError) as exc:
                errors += 1
                self.stderr.write(self.style.ERROR(
                    f"Could not sync asset {asset.pk}: {exc}"
                ))

        self.stdout.write(
            f"Finished: {succeeded} published, {failed} failed, "
            f"{still_running} still processing, {errors} sync errors."
        )
