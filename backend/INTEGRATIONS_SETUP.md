# LarkTribe integrations setup

All secrets belong in the backend `.env` locally and the backend service's Environment settings in production. Never put provider secrets in Next.js `NEXT_PUBLIC_*` variables or the Flutter app.

## 1. AI virtual try-on — FASHN

Set:

- `FASHN_API_KEY`
- `FASHN_MODEL=tryon-v1.6`

The first try-on asks for one selfie and one full-body photo. FASHN `model-create` uses those references to create the shopper avatar; the product is then rendered with `tryon-v1.6`. The avatar is reused for subsequent products for 2 days, so the shopper does not need to upload both photos again during that window. FASHN's model-create stage is experimental and uses additional provider credits on the first avatar creation; test it with a small group before enabling it for all shoppers.

API routes:

- `GET /api/tryon/config/`
- `GET /api/tryon/avatar/` (authenticated)
- `POST /api/tryon/` (authenticated multipart: `selfie`, `photo`, `product`, `consent=true`)
- `GET /api/tryon/{id}/`

The original uploaded photos are not stored by LarkTribe. They are transmitted to FASHN for generation. Provider-generated image URLs are time-limited; persistent saved-look storage needs a durable image bucket before previews can be guaranteed long term. This feature currently produces a photorealistic 2D try-on image for one garment at a time; multi-item mix-and-match and a rotatable 3D human avatar are not implemented. Product 360° viewing remains a separate GLB/turntable feature.

## 2. AI assistant — Gemini

Set:

- `GEMINI_API_KEY`
- `GEMINI_MODEL=gemini-3.5-flash-lite`
- `GEMINI_MAX_DAILY_CALLS=100`

The assistant uses existing store answers and product/order rules first, then uses Gemini for unmatched natural-language support questions. The daily call cap is a cost guard. If the key is absent or the cap is reached, the existing rules-based fallback remains available.

## 3. Card payments — Stripe Checkout

Set:

- `PUBLIC_SITE_URL` to the deployed storefront origin (not localhost)
- `CARD_PAYMENT_PROVIDER=auto` (prefers Stripe; set to `paystack` to force the Kenya fallback)
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_CURRENCY=kes`

If Stripe cannot onboard the Kenyan business or confirm payouts, configure Paystack instead:

- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_WEBHOOK_SECRET` (the `whsec_` signing secret from Paystack)
- `PAYSTACK_CURRENCY=KES`

In `auto` mode, LarkTribe selects Stripe when fully configured, otherwise Paystack. The card option is hidden until the selected provider has its required keys and a production HTTPS storefront URL. Paystack Checkout is restricted to card channels for this card option; M-Pesa remains the separate Daraja method.

Register the Stripe webhook in Stripe:

`https://YOUR_API_HOST/api/orders/stripe/webhook/`

Subscribe to `checkout.session.completed` and `checkout.session.expired`.

If using Paystack, register:

`https://YOUR_API_HOST/api/orders/paystack/webhook/`

Subscribe to `charge.success`. The webhook signature is checked against the raw request body and the transaction is independently verified with Paystack before an order is marked paid. The amount, currency and unique reference must match the order. Paystack's Kenya documentation confirms KES checkout amounts are sent in cents (KES 5,000 = 500,000). See <https://paystack.com/docs/v2/ke/payments> and <https://paystack.com/docs/payments/webhooks/>.

The browser redirect is never treated as proof of payment. Complete the chosen provider's business verification and confirm its payout route to the LarkTribe business bank account before enabling live card payments.

## 4. Instagram, Facebook and TikTok

Set:

- `META_PIXEL_ID`
- `TIKTOK_PIXEL_ID`
- `INSTAGRAM_URL`
- `FACEBOOK_URL`
- `TIKTOK_URL`
- `CATALOG_FEED_TOKEN` (recommended)

Catalog feed endpoints:

- `https://YOUR_API_HOST/api/integrations/feeds/meta.csv?token=YOUR_CATALOG_FEED_TOKEN`
- `https://YOUR_API_HOST/api/integrations/feeds/tiktok.csv?token=YOUR_CATALOG_FEED_TOKEN`

Add each feed as a scheduled catalog data source in the corresponding Meta Commerce Manager / TikTok catalog account. The feed refreshes product data; it does not bypass shop eligibility, business verification, catalog review or regional availability. Website pixel scripts and events load only after the shopper grants marketing consent. Native Meta/TikTok SDK tracking is not yet wired into the Flutter app.

The current implementation provides catalog feeds, website pixel events and social profile links. The Flutter app currently sends first-party shopping events to LarkTribe; native Meta/TikTok app SDK tracking is not enabled yet because it requires app-specific Meta/TikTok application identifiers, native SDK configuration and a separate in-app marketing-consent flow. Pixel IDs alone are not enough for native app events. A unified inbox for Instagram/Facebook messages and comments, TikTok messages/comments, and direct order management through those platforms still requires approved Meta/TikTok app credentials, webhook subscriptions and a connected inbox workflow.

## 5. WhatsApp

Set `WHATSAPP_BUSINESS_NUMBER` to the business number in international digits (for example, `2547XXXXXXXX`, without plus signs or spaces). The website and Flutter account screen then display a WhatsApp click-to-chat shortcut. Automated WhatsApp order notifications require a verified WhatsApp Cloud API sender, access token, phone-number ID and approved message templates; those are not enabled by the click-to-chat shortcut.

## 6. Consented GPS and delivery

Set:

- `GOOGLE_MAPS_API_KEY` (enable Geocoding API)
- `STORE_LATITUDE`, `STORE_LONGITUDE`, `STORE_CITY`
- `DELIVERY_BASE_FEE_KES`, `DELIVERY_PER_KM_KES`, `DELIVERY_FREE_THRESHOLD_KES`, `DELIVERY_ETA_BASE`
- `PICKUP_POINT_NAME`, `PICKUP_POINT_ADDRESS`, `PICKUP_POINT_CITY`, `PICKUP_POINT_LATITUDE`, `PICKUP_POINT_LONGITUDE`, `PICKUP_POINT_OPENING_HOURS`

Location is requested only after the shopper taps **Use my location**. City-level analytics records the resolved city, not raw GPS coordinates. If the shopper chooses to attach a delivery pin to an order, those coordinates are stored on that order for fulfilment. Without Google Geocoding and store/pickup coordinates, city recommendations and distance-based fees fall back to the configured defaults.

## 7. Deployment

The backend build script runs Django migrations. After adding the environment variables, redeploy/restart the backend, then verify:

- `GET /api/health/`
- `GET /api/integrations/public-config/`
- `GET /api/tryon/config/`
- `GET /api/tryon/avatar/` (while signed in)
- `GET /api/integrations/delivery-estimate/?lat=...&lng=...&subtotal=...`
- `GET /api/integrations/feeds/meta.csv?token=...`
- `GET /api/integrations/feeds/tiktok.csv?token=...`

Do not enable public checkout until the Stripe webhook is configured and tested.
