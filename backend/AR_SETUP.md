# LarkTribe product 3D and augmented reality

The catalogue supports one generated 3D asset set per product colour. Generated GLB/USDZ/poster files are saved on the DigitalOcean Droplet filesystem under Django MEDIA_ROOT. The same HTTPS API media URLs are returned to the Next.js storefront and Flutter app.

## Required backend environment

Only the Meshy generation key is required for this workflow:

- `MESHY_API_KEY`: Meshy Developer API key, kept only on the backend.
- `PUBLIC_BACKEND_URL` (optional): public HTTPS base URL for the Django API. It defaults to `https://api.larktribe.com`. Set it only if the API uses a different hostname.

No DigitalOcean Spaces, Cloudflare R2, AWS S3, or storage access keys are used. DigitalOcean Droplet storage is used directly through Django's `MEDIA_ROOT`.

The production Compose configuration mounts `/opt/larktribe-data/media` into the backend at `/app/data/media` and mounts that same host directory read-only into Nginx for public `/media/` delivery. This keeps generated files across container rebuilds. Ensure the host directory exists and is writable by the backend container's application user.

GLB files are limited to 40 MB and USDZ files to 100 MB. Nginx allows large model delivery and supports byte-range requests for model viewers.

## Product photo requirements

For each colour that should have its own AR model:

1. Upload a clear front photo and a clear back photo, both assigned to the exact same product colour.
2. Add side/detail photos where available (up to four source images are sent to Meshy).
3. Do not mix images from different colours in one colour gallery. A colour without its own photos is deliberately not assigned another colour's model.

For a product without colour variants, upload untagged/general front and back images.

AI-generated garment geometry is a visual approximation. It is not a body-fit measurement, a fabric simulation, or a guarantee that a garment will fit exactly as it appears in AR.

## Start generation

1. Confirm the backend environment above is configured, install backend requirements, and apply migrations with `python manage.py migrate`.
2. Open Django Admin → Products.
3. Select the products, then choose **Generate 3D / AR models for selected products (uses Meshy credits)**.
4. The action creates a separate Meshy task for each colour. The product detail page and clients expose the current state and available assets.
5. Open the product page to see the status update; the product API's `/3d-status/` endpoint also imports finished assets into persistent local media storage.

Generation uses Meshy credits. Do not bulk-select the entire catalogue until a small group of representative garments has passed visual review.

## Keep publishing reliable

Run the management command on a schedule so completed Meshy assets are saved to the Droplet media volume even if no shopper has the product page open:

```bash
python manage.py sync_product_3d_assets
```

For the Docker Compose production backend, schedule it on the host (adjust the compose directory/service name only if your deployment differs):

```cron
*/5 * * * * cd /opt/larktribe && docker compose --env-file /etc/larktribe/larktribe.env exec -T backend python manage.py sync_product_3d_assets >> /var/log/larktribe-ar-sync.log 2>&1
```

The command is safe to rerun: it checks only queued/processing jobs and writes to stable filesystem paths for each product/colour.

## Client behaviour

- Website: GLB interactive viewer, Android Scene Viewer / WebXR where supported, and iOS Quick Look using USDZ.
- Flutter Android: GLB interactive viewer and Scene Viewer on ARCore-compatible devices.
- Flutter iOS: GLB interactive viewer and Quick Look when the generated USDZ is available.
- Unsupported browsers/devices retain the photo gallery and normal 3D interaction where possible. AR is capability-dependent and cannot be guaranteed on every phone or desktop browser.
