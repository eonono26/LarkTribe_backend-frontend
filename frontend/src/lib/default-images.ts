/** Curated editorial fallbacks used only when an admin has not uploaded imagery.
 * Category defaults feature Nairobi-based fashion and family photography.
 */
const photo = (id: string, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export const DEFAULT_PRODUCT_IMAGE = photo("photo-1445205170230-053b83016050", 1000);

export const DEFAULT_CATEGORY_IMAGES = {
  babies: photo("photo-1752057931418-9cdf5b0d849d"),
  kids: photo("photo-1664990594725-552201db8079"),
  women: photo("photo-1773864931052-ea56474bcc84"),
  men: photo("photo-1773864930124-ebd6fa98316e"),
} as const;

export function defaultCategoryImage(label: string): string {
  const key = label.toLowerCase();
  if (key.includes("baby") || key.includes("babies")) return DEFAULT_CATEGORY_IMAGES.babies;
  if (key.includes("kid")) return DEFAULT_CATEGORY_IMAGES.kids;
  if (key.includes("women") || key.includes("woman")) return DEFAULT_CATEGORY_IMAGES.women;
  if (key.includes("men") || key.includes("man")) return DEFAULT_CATEGORY_IMAGES.men;
  return DEFAULT_PRODUCT_IMAGE;
}
