# LarkTribe product 3D and augmented reality

The catalogue supports one generated 3D asset set per product colour. The same public asset URLs are returned by the Django API to the Next.js storefront and Flutter app.

## Required backend environment

Configure these on the backend runtime (never in the browser or Flutter app):

- `MESHY_API_KEY`: Meshy Developer API key.
- `AR_STORAGE_ENDPOINT_URL`: DigitalOcean Spaces region endpoint, for example `https://nyc3.digitaloceanspaces.com`. Do not append the Space name to this endpoint. Use the region where you create the Space.
- `AR_STORAGE_BUCKET_NAME`: DigitalOcean Space name, for example `larktribe-3d-assets`.
- `AR_STORAGE_REGION_NAME`: your Space region, e.g. `nyc3`, `sfo3`, `ams3` or `sgp1`.
- `AR_STORAGE_ACCESS_KEY_ID` and `AR_STORAGE_SECRET_ACCESS_KEY`: DigitalOcean Spaces access key and secret key with read/write access to the Space.
- `AR_STORAGE_PUBLIC_BASE_URL`: public HTTPS Space origin or its DigitalOcean Spaces CDN URL, without a trailing slash. For example `https://larktribe-3d-assets.nyc3.digitaloceanspaces.com` or `https://larktribe-3d-assets.nyc3.cdn.digitaloceanspaces.com`.

The generated GLB is limited to 40 MB to match the storefront's same-origin asset proxy. USDZ is published separately for iOS Quick Look. The Space must serve published model objects publicly over HTTPS; keep the access keys private. Enable the DigitalOcean Spaces CDN if desired and configure Space CORS for public model downloads with `GET` and `HEAD`, allow the storefront and the embedded Flutter WebView origin (or `*` for public read-only objects), and expose `Content-Length`, `Content-Range`, `Accept-Ranges` and `ETag`.

## Product photo requirements

For each colour that should have its own AR model:

1. Upload a clear front photo and a clear back photo, both assigned to the exact same product colour.
2. Add side/detail photos where available (up to four source images are sent to Meshy).
3. Do not mix images from different colours in one colour gallery. A colour without its own photos is deliberately not assigned another colour's model.

For a product without colour variants, upload untagged/general front and back images.

AI-generated garment geometry is a visual approximation. It is not a body-fit measurement, a fabric simulation, or a guarantee that a garment will fit exactly as it appears in AR.

## Start generation

1. Confirm the backend environment above is configured, install backend requirements (including `boto3`), and apply migrations with `python manage.py migrate`.
2. Open Django Admin → Products.
3. Select the products, then choose **Generate 3D / AR models for selected products (uses Meshy credits)**.
4. The action creates a separate Meshy task for each colour. The product detail page and clients expose the current state and available assets.
5. Open the product page to see the status update; the product API's `/3d-status/` endpoint also imports finished assets into R2.

Generation uses Meshy credits. Do not bulk-select the entire catalogue until a small group of representative garments has passed visual review.

## Keep publishing reliable

Run the management command on a schedule so completed Meshy assets are copied into DigitalOcean Spaces even if no shopper has the product page open:

```bash
python manage.py sync_product_3d_assets
```

For the Docker Compose production backend, schedule it on the host (adjust the compose directory/service name only if your deployment differs):

```cron
*/5 * * * * cd /opt/larktribe && docker compose --env-file /etc/larktribe/larktribe.env exec -T backend python manage.py sync_product_3d_assets >> /var/log/larktribe-ar-sync.log 2>&1
```

The command is safe to rerun: it checks only queued/processing jobs and publishes to stable object keys for each product/colour.

## Client behaviour

- Website: GLB interactive viewer, Android Scene Viewer / WebXR where supported, and iOS Quick Look using USDZ.
- Flutter Android: GLB interactive viewer and Scene Viewer on ARCore-compatible devices.
- Flutter iOS: GLB interactive viewer and Quick Look when the generated USDZ is available.
- Unsupported browsers/devices retain the photo gallery and normal 3D interaction where possible. AR is capability-dependent and cannot be guaranteed on every phone or desktop browser.
