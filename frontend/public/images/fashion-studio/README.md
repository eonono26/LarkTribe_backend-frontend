# LarkTribe Fashion Studio visual assets

The outfit builder loads the optional model base and automatically checks for registered garment variants. If an asset is not present, it falls back to the live catalogue product image and the neutral mannequin.

## Required base model
- `model-base.webp` — full-length fictional adult model, front-facing, transparent background, 1024×1536. The base outfit should match the default selected pieces. Keep identity, framing and pose consistent across all variants.

## Registered garment variants
Use the same 1024×1536 canvas, transparent background, exact body registration and camera framing as `model-base.webp`. Each variant must show the same model with only the named garment changed; other body and clothing pixels should remain identical:
- `top-black.webp`
- `top-burgundy.webp`
- `bottom-cream.webp`
- `bottom-black.webp`
- `shoes-white.webp`
- `shoes-black.webp`
- `bag-cream.webp`
- `bag-burgundy.webp`

The builder selects a variant from the product name and catalogue colour values, clips it to that garment area, and keeps the catalogue product image underneath as a fallback. Product IDs, prices, sizes, stock and cart actions still come from LarkTribe. These visual assets do not claim AI-generated fit accuracy.
