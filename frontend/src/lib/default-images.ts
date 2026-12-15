/** Curated editorial fallbacks used only when an admin has not uploaded imagery.
 * Category defaults feature Nairobi-based fashion and family photography.
 */
const photo = (id: string, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export const DEFAULT_PRODUCT_IMAGE = "https://lh3.googleusercontent.com/aida/ALJJyrCSyMtGF7gd3iFwXy2npKFOJunmg6irsQBOXExUC2sfITk4LBrYrjAXgj9jjQwaXjiXOIzoQYAP17Kd7tR03oDPtxpbfBQm55uHDTg-vvXc-Rol3V0-Jm_7DdcdW5vsqkbpUwTxnjMvTKSyjWAAo7jsL72DagCBXbyQusVZjdn-MSuIiN9qo-31pUzdPmzm56N68slkGJbVVhyAFQr8OSSvyg6gO_xormZ74__3EsEE9i2bulVPxCA33x4xRQ";

export const DEFAULT_CATEGORY_IMAGES = {
  babies: photo("photo-1752057931418-9cdf5b0d849d"),
  kids: photo("photo-1664990594725-552201db8079"),
  women: "https://lh3.googleusercontent.com/aida/ALJJyrBMXQgxEvCsccGBl3pep_HfqW7e46SHrf8fQZ35rEvdPFTzNdgt-Lv92EYVtMlPu9_1h-gsxV55786jGYPV5BKzjtHIyDbXXgdWDyHSCzURlnj0hT1CjNFuuB4iCadIQdBzWcOS0BDwYb3uci1HtszNLlB-AowUmEJYU3nVnxxW4T55HOxkMMHUh9naQOjlt3hI63ycIsQHyQ3dO25mwzGPkEMDwo3Hha--WghlvoHg4jBJtIc-lofendalrdtqOHLnHvz0",
  men: "https://lh3.googleusercontent.com/aida/ALJJyrD2ZQ4WjIxkxfCEJzz-vEIKA3yYYyjY2m45Cat5KYfkwDH-Arcyq1CcZ24XTPlvZ85wQdGdBUMgpJY_YtxHzCAdCnitHhrW8oQKHvL1oL79PNnmyz0xII_IyMyLp8FRJd9U2XQlxp5ucBCmLHtyljp57UtZ-0wCNF7kCUBXhSTCvcmv0Xs0EypNE87jGzfKAB-ooEshKfUnhBmTcz7DHv0r4zbjjFS6ZnUoAtURfhwziz3_eqH5rKwtcR1IMNuBFB8Egw",
} as const;

export function defaultCategoryImage(label: string): string {
  const key = label.toLowerCase();
  if (key.includes("baby") || key.includes("babies")) return DEFAULT_CATEGORY_IMAGES.babies;
  if (key.includes("kid")) return DEFAULT_CATEGORY_IMAGES.kids;
  if (key.includes("women") || key.includes("woman")) return DEFAULT_CATEGORY_IMAGES.women;
  if (key.includes("men") || key.includes("man")) return DEFAULT_CATEGORY_IMAGES.men;
  return DEFAULT_PRODUCT_IMAGE;
}
