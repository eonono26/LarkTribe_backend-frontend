/** Curated editorial photo fallbacks used only when an admin has not uploaded imagery. */
const photo = (id: string, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export const DEFAULT_PRODUCT_IMAGE = photo("photo-1445205170230-053b83016050", 1000);

export const DEFAULT_CATEGORY_IMAGES = {
  babies: photo("photo-1519689680058-324335c77eba"),
  kids: photo("photo-1503919005314-30d93d07d823"),
  women: photo("photo-1483985988355-763728e1935b"),
  men: photo("photo-1515886657613-9f3515b0c78f"),
} as const;

export function defaultCategoryImage(label: string): string {
  const key = label.toLowerCase();
  if (key.includes("baby") || key.includes("babies")) return DEFAULT_CATEGORY_IMAGES.babies;
  if (key.includes("kid")) return DEFAULT_CATEGORY_IMAGES.kids;
  if (key.includes("women") || key.includes("woman")) return DEFAULT_CATEGORY_IMAGES.women;
  if (key.includes("men") || key.includes("man")) return DEFAULT_CATEGORY_IMAGES.men;
  return DEFAULT_PRODUCT_IMAGE;
}
