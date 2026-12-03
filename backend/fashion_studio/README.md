# LarkTribe Fashion Studio

Fashion Studio is an additive app. It does not replace the catalogue, product GLB/USDZ pipeline, existing ModelViewer, showroom, checkout, or stable single-product try-on.

## Deploy

1. Deploy the backend and frontend feature branch after CI passes.
2. Run the normal Django migration step:

   `python manage.py migrate`

3. Do not set the experimental provider flag until the FASHN Agent credits and terms are approved. To enable multi-item outfit try-on, set the backend environment variable:

   `FASHN_AGENT_ENABLED=true`

   The existing server-side `FASHN_API_KEY` is also required. The default is disabled. The API enforces consent and limits each account to three outfit generations per day.

## Publish a QR AR campaign scene

In Django Admin, open **Fashion Studio → AR scenes** and create a scene:

- `title`, `slug`, and a distinct `marker_code`
- Optional catalogue `product_id` for the Shop This Look action
- `model_url`: public HTTPS URL to an animated or static GLB
- `video_url`: optional public HTTPS MP4/WebM campaign clip
- `poster_url`: optional image
- Set `active=true` only when the assets are publicly reachable

The QR payload is exactly:

`LARKTRIBE-AR:<marker_code>`

The Fashion Studio screen can copy this payload for QR label creation. Its web camera scanner (where BarcodeDetector is supported) and Flutter camera scanner resolve the payload and launch the scene. A product QR can contain the product slug or its product page URL.

## API

- `GET /api/fashion-studio/config/`
- `GET|POST /api/fashion-studio/wardrobe/`
- `GET|POST /api/fashion-studio/outfits/`
- `GET /api/fashion-studio/outfits/shared/<uuid>/`
- `GET /api/fashion-studio/ar/scenes/`
- `GET /api/fashion-studio/qr/resolve/?code=<payload>`
- `POST /api/fashion-studio/stylist/`
- `POST /api/fashion-studio/outfit-tryon/` and `GET /api/fashion-studio/outfit-tryon/<id>/`

## Important limitations

- FASHN Agent Images is experimental, has a six-image input limit and bills per generated operation. The multi-item route is opt-in and separate from the stable single-item try-on. See the [FASHN Agent Images API](https://docs.fashn.ai/api-reference/agent-images).
- AI previews are visual simulations, not fit or measurement guarantees.
- The QR-based digital fitting-room flow is software-only. A physical RFID smart mirror requires store hardware and an integration project.
- AR scenes must be supplied with real public GLB/video assets; the app does not fabricate model assets.
