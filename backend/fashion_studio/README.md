# LarkTribe Fashion Studio

Fashion Studio is a 2D-only customer experience built around live catalogue products and admin-published runway photography. It does not use product 3D models, AR scenes, GLB/USDZ assets, body scanning, or AI photo try-on.

## Deploy

After pulling the backend changes on `master`, run the normal Django migration step:

```bash
python manage.py migrate
python manage.py check
```

The migration removes the retired multi-garment try-on job table. Existing customer wardrobe, outfit, planner, and community data remain separate from that retired feature.

## API

- `GET /api/fashion-studio/runway/collections/` — published runway collections, looks, and linked active catalogue products.
- `GET /api/fashion-studio/wardrobe/` and `POST /api/fashion-studio/wardrobe/` — customer's saved catalogue pieces.
- `DELETE /api/fashion-studio/wardrobe/<id>/` — remove a saved wardrobe piece.
- `GET /api/fashion-studio/outfits/` and `POST /api/fashion-studio/outfits/` — saved outfit combinations.
- `GET /api/fashion-studio/outfits/shared/<uuid>/` — public shared outfit.
- `DELETE /api/fashion-studio/outfits/<id>/` — delete an owned outfit.
- `GET /api/fashion-studio/planner/` and `POST /api/fashion-studio/planner/` — weekly outfit planner.
- `DELETE /api/fashion-studio/planner/<id>/` — remove a planned item.
- `GET /api/fashion-studio/community/` and `POST /api/fashion-studio/community/` — community looks.
- `POST /api/fashion-studio/community/<id>/vote/` — toggle a vote.

## Customer experience

The website and Flutter app use the same published runway collections and active product catalogue. Customers can browse the 2D lookbook, open linked products, save wardrobe pieces and outfits, plan weekly looks, and share or vote on community looks. All product selection and checkout continue through the normal catalogue and cart flows.

## Admin

Runway collections and their looks are managed from the existing admin runway workspace. A look can link to active catalogue products and optional image pin coordinates. Only published collections within their publication window are returned to shoppers.
