/** Stitch-supplied editorial placeholders. Live API media always takes precedence. */
export const DEFAULT_PRODUCT_IMAGE = "https://lh3.googleusercontent.com/aida/ALJJyrAvdsF5DFOC-H4KBxDT1SL2CIHSoj8TsKv2rzycf43Q25EQOg6F633_llyaL9r0sDemo2ZaTNw-LwjJAwOf2qN4BQm1oCTBPNPU_oUXkHJYFc8e-scyGBCklvj9DDpFZiwR6ZqmcZ9D2i8e-YzO4d00t0T7reS0XyIdx0nDhvRFLAzNvQjG_NJDc27sLeE7x95qqo7hYP2DHpguOozwHVg-meUoqacz4ZnOFynBk9KkYvYjfX8QlDP3";

export const DEFAULT_PRODUCT_GALLERY = [
  {
    id: -1,
    image: DEFAULT_PRODUCT_IMAGE,
    alt_text: "Camel Double-Faced Wool Coat — front view",
    order: 0,
  },
  {
    id: -2,
    image: "https://lh3.googleusercontent.com/aida/ALJJyrClFeNkHxYQuU8U_M_g7mF5LsZY_D28CMiTA1eYirWIldmNSAxwXwTW0rR6xvAvCbGHAmLAEUdkrclB_kJfCSREjDCODthaY2sYA3wFWxCdlgDBURQBfWtBj3PTe0wtZ1O210KnPp0M0Mf8TLSm0-loUetp-49qnor593nMMML57tXYASm7B676CtwIxJrDMX8OYiihB0FwQ-1yH00pVm7MkejskbEUxL0Ac4Dq7AodLog-6NaN",
    alt_text: "Camel Double-Faced Wool Coat — back view",
    order: 1,
  },
  {
    id: -3,
    image: "https://lh3.googleusercontent.com/aida/ALJJyrCRVYqlSl1mC_MHi-Ol9beqsinXI2I72TZZBteLF35AtEOMsU0hPNRiIWJFS2rCirqPAzrT2QRyMPNprQFP3Tih6PTSfNuIJlprfepJX9a-sV18H_aiFA04V0E3EV3JbNQao9Rx0dvNsR6CSfXhimgAzQrGlt12SvR0pAgK4SvkcPjWU3jTlwY04gii2eOYAq4RRphvIM0c-JsPV3kGDOXieuYyLmcKdMosYf1zB8yx7HBx2orHqw",
    alt_text: "Camel Double-Faced Wool Coat — side view",
    order: 2,
  },
  {
    id: -4,
    image: "https://lh3.googleusercontent.com/aida/ALJJyrAQvAPuy5NYyP0E3FbVLGEDaaKMpTCN2dUnd3OMC1RJPldDMQC6Aaz-WTuvXZOPYrvM5Z26hKxtbSW2KA-_Mb-fp2wOfeK-8MD7vyJFUgNdoMel0y4zps5jE5nwB2Ya4PzMj3ZcciskelS292e7b8HDxEndeLCP8yJXs-p6gdYto8QKzjHWkmHIgb7_S9xaHiltQfi5NM1cPflIjCvkyI6pXLberZhJvR8Vh4k6cn0HZA7s4ny9Swc-",
    alt_text: "Camel Double-Faced Wool Coat — lapel and button detail",
    order: 3,
  },
] as const;

export const DEFAULT_CATEGORY_IMAGES = {
  women: "https://lh3.googleusercontent.com/aida/ALJJyrBMXQgxEvCsccGBl3pep_HfqW7e46SHrf8fQZ35rEvdPFTzNdgt-Lv92EYVtMlPu9_1h-gsxV55786jGYPV5BKzjtHIyDbXXgdWDyHSCzURlnj0hT1CjNFuuB4iCadIQdBzWcOS0BDwYb3uci1HtszNLlB-AowUmEJYU3nVnxxW4T55HOxkMMHUh9naQOjlt3hI63ycIsQHyQ3dO25mwzGPkEMDwo3Hha--WghlvoHg4jBJtIc-lofendalrdtqOHLnHvz0",
  men: "https://lh3.googleusercontent.com/aida/ALJJyrD2ZQ4WjIxkxfCEJzz-vEIKA3yYYyjY2m45Cat5KYfkwDH-Arcyq1CcZ24XTPlvZ85wQdGdBUMgpJY_YtxHzCAdCnitHhrW8oQKHvL1oL79PNnmyz0xII_IyMyLp8FRJd9U2XQlxp5ucBCmLHtyljp57UtZ-0wCNF7kCUBXhSTCvcmv0Xs0EypNE87jGzfKAB-ooEshKfUnhBmTcz7DHv0r4zbjjFS6ZnUoAtURfhwziz3_eqH5rKwtcR1IMNuBFB8Egw",
  clothing: "https://lh3.googleusercontent.com/aida/ALJJyrBtAb1m8qtyGzFcD0XkovCsGYtwpbRD4xrI1yqKFGqPQcG-emjlwlausqBlrebx7PyhjPoesbuV1hn7DEr-odwaHvO0uOe1iYespQ_VkQ2Wy-tO40DGbAbuTXi0SHhxe3IY-M-mfmNclVIGfszZBZTvbBJPTrtBjtFVfeP3kGbhSSYRS4GkcMtOVcHc7LAy69m1kYNBAPLzdG4KO5VemVDrsAEnSkrjTzHOwS49E9Vgcgb8xO59dAu27Q",
  dresses: "https://lh3.googleusercontent.com/aida/ALJJyrAs0L3_45K2hZF-xUpMO3leXS6b97s0SwGm4nBXskrct6gW-wyKWOPvaQd2ZwtjBPHfL-q9ATnkc02kVxTaufaymrRxxLeeW4mwgBx5aY0DRXEA74YKitekUDsRxoZFbFdag0ilOBnS8so8NZjE_EP31z18WHF7zzQ_fHF_EOO2dvKWGGzce8V0gRSxdw-ng0FCNXpwi4sDym_6t_xeuxeeb_Ups3XYjmC3oBn3hZ_UWd9l0LmPAPEocXTfw2E",
  shoes: "https://lh3.googleusercontent.com/aida/ALJJyrAJVYaOB7ap90nhbLzqylQ2LoYRwpfFrVu2ZAzf0fUkggYC5JX4HAXaspABBajxXNhMipiutZudxY_c3mbZoihFewamVU_tMUMvmxOJ58aNMZfd4zsX_AE5cuG4CnM9of9SekL2Bqqk8YpSza-xEVHMO-johbQTBEIQNPS-d8FjtYnDzMER-qzdkhNPEPq7kFT7j0eNVXqy4URO8pXnyJhGEZwSvNQWRqu_LyYOumU2STNqiNkMzWjGiE5nsQB4",
  bags: "https://lh3.googleusercontent.com/aida/ALJJyrDAgWJKVJ0hQ-oJRKYbyMcERnh2G277Cgr6VnTBO217s15ApUtNxu6mvkyio27abDMjFq_rGKe6rz_hcmkKV3GtL6ZRTyYrxnvjJyNVsSdIsTudhxda7C-V5oyP8d8RkU5OqdC6IjAoga32GdSuluws553J3XUk48fnkiXR3M51VONs3oonY72oQp5_BFP6Hnk-aWn2qb5a_J_keUsJcC6rposc3ivP_cqFWRnNgfWMpgPkXsWojFg6ugg",
  accessories: "https://lh3.googleusercontent.com/aida/ALJJyrBEyoiAzuzqGKTV9dbgrSoWP86u6xpfcU4kmlExJSu52WbsrG74q2Bjj8TNWiySbgMCYjDCIhRVHo9ts69HnJrdORo86ZQp3BXOMuMALdDttNV250u49aW8CH-8xHx7RqJCixfEbnbYC51AB8eoP9bg0j-A31AurAqjOAmN40tW7BL8l4-wWvnZAujQWh511iy8bYeb9durOeZBxefBfhEU8mNuhJizfe15qncS4XjbwFI734HqSoc2",
  outerwear: "https://lh3.googleusercontent.com/aida/ALJJyrBgjFZ24rLOFrc_-P7sI_g2cW4o_V73G-uVVxgRz-xIeFjDVT6h2bJJeyI_5Qect1RmWxP5nkuiIK5oyRIw4ucylQi3uyVXTpzdmt10U-osmLjBZfH34mbEFCIbvD5pYD34fV1Xdj2K1komYfwBgCTG5Ls3_kutduQXcZ__FaXiPWrdj-RDtwG7Ba1Ma8evWuthcOZ7bOTliFFFc78CcOGFSFlsPUaSTos_v1Q1vlMPPXM7mNRIK72amlrMDZa6",
  knitwear: "https://lh3.googleusercontent.com/aida/ALJJyrB-QESf2Vh1sofccYktz6HdyJG0IGQPtviyyG6xMx3y5P6VFfkATY_q5DRjBZEAH8fEYekAR21Dn0EKe3cjbLJQNV_ZOlUOl2g10uDqgXiL8tQbgyMxTD2NRjwXigpUPG2VztrlrM2itDYpqG8IDD6BELN_iH_QLuexyCHCn-V1s8jaKBItUVJt6mVULOMR3LSu_YL73aaoDRMkcv6zEXqYVWc_kbMESqEbhWbHBJS9B51n0yzYVej6QnjrIcRd_A",
} as const;


/** Product-specific fallback photography taken directly from the Stitch export. */
export const DEFAULT_PRODUCT_IMAGES = {
  coat: "https://lh3.googleusercontent.com/aida/ALJJyrBgjFZ24rLOFrc_-P7sI_g2cW4o_V73G-uVVxgRz-xIeFjDVT6h2bJJeyI_5Qect1RmWxP5nkuiIK5oyRIw4ucylQi3uyVXTpzdmt10U-osmLjBZfH34mbEFCIbvD5pYD34fV1Xdj2K1komYfwBgCTG5Ls3_kutduQXcZ__FaXiPWrdj-RDtwG7Ba1Ma8evWuthcOZ7bOTliFFFc78CcOGFSFlsPUaSTos_v1Q1vlMPPXM7mNRIK72amlrMDZa6",
  dress: "https://lh3.googleusercontent.com/aida/ALJJyrAs0L3_45K2hZF-xUpMO3leXS6b97s0SwGm4nBXskrct6gW-wyKWOPvaQd2ZwtjBPHfL-q9ATnkc02kVxTaufaymrRxxLeeW4mwgBx5aY0DRXEA74YKitekUDsRxoZFbFdag0ilOBnS8so8NZjE_EP31z18WHF7zzQ_fHF_EOO2dvKWGGzce8V0gRSxdw-ng0FCNXpwi4sDym_6t_xeuxeeb_Ups3XYjmC3oBn3hZ_UWd9l0LmPAPEocXTfw2E",
  blazer: "https://lh3.googleusercontent.com/aida/ALJJyrAYn5btn287qMkXMIpl6OipSlwtnAL7RCAUkGtGMrd_UyOFOPZ88LUkopXS9G8rWvPkd7WikRzAUuMArVCVlLuT0jp_WB0DWWbRAXjXLkCGqbfGFtawoyUzhRXFUX5ddGV22Kd45PBFE19Glj70o7YCKr3Yw7AYzbdqb586PubcOeV1rRArZ2iM62m-T3UBRXmtGd972nmW9RJsjb8ZcjpJtuKEZn1uwwPk5sJ9v51XC6vNMwX889saobMl2p8",
  skirt: "https://lh3.googleusercontent.com/aida/ALJJyrA4V2ta1AI6tu0AyNw_S2MWXgiTOSc5mn6aME1DBR3oB9qnRTa2VHq3SymvfOe3AUNTJljWgcQzDEJlm4I8pv6UtpXmZO18cGlemqDZBya9eKdZ1CYkr1RULi52DxWPrb6D0tirzIu0zg2Kww2JNyi-HY-v1EJ0IFTXRt9ekm2g-xQ3ewKH8eWLcGFcPMX3xP_9GEfngOqglbziREei9hs635GemsOgkw6oQ72oRlb0zzpsVuwHAmTZoQ",
  denim: "https://lh3.googleusercontent.com/aida/ALJJyrD6l7nBWnIGg3iBdjWIcBq-Nzr94mOGNJWWI2gPgX9poMznG_DwBeLdvjbXNwPkmrZdAfBeenGDX9IRcepsuI2CRdvxdCPeXSea6TlOdNcvZhe62TMTnFdMExnmORXw50qQ6y2uKdVsWuuPLmK9fU_DvVd3pjlDmXWjj2YcYRxZtGqvy8B78dxT2d_g0wMToD9vGFD_lovJ9pUKGf-R7aKozwCbXXGPJ8v6Sjjk2I-zW-jw6diVdCwQSmA",
  tote: "https://lh3.googleusercontent.com/aida/ALJJyrDAgWJKVJ0hQ-oJRKYbyMcERnh2G277Cgr6VnTBO217s15ApUtNxu6mvkyio27abDMjFq_rGKe6rz_hcmkKV3GtL6ZRTyYrxnvjJyNVsSdIsTudhxda7C-V5oyP8d8RkU5OqdC6IjAoga32GdSuluws553J3XUk48fnkiXR3M51VONs3oonY72oQp5_BFP6Hnk-aWn2qb5a_J_keUsJcC6rposc3ivP_cqFWRnNgfWMpgPkXsWojFg6ugg",
  shoes: "https://lh3.googleusercontent.com/aida/ALJJyrAJVYaOB7ap90nhbLzqylQ2LoYRwpfFrVu2ZAzf0fUkggYC5JX4HAXaspABBajxXNhMipiutZudxY_c3mbZoihFewamVU_tMUMvmxOJ58aNMZfd4zsX_AE5cuG4CnM9of9SekL2Bqqk8YpSza-xEVHMO-johbQTBEIQNPS-d8FjtYnDzMER-qzdkhNPEPq7kFT7j0eNVXqy4URO8pXnyJhGEZwSvNQWRqu_LyYOumU2STNqiNkMzWjGiE5nsQB4",
  knitwear: "https://lh3.googleusercontent.com/aida/ALJJyrBt_RLiTeVv0C_VXfCW_-yWPL6VLbGEuMhMx_UD92pnA8OwLGJvOZ7aMzL17KzmIlRjcnGVKADEZS-oXH6tPuwryHe1LxG3VixmXl-B4JgW20KjcFdKX1fdxatuQkzKgYnA0SXnUqFIKZCM-kAS3QCbnaJCYCOlcC1MFzx7mlzV5KSRR-Pvdbk6rs0fJrVZDIbn9zi61fFMIphMbfIT4HMz-dosDFXLGnoVYoBBiSOXRD5v5caPsfzxhxlzkmw",
  trench: "https://lh3.googleusercontent.com/aida/ALJJyrCpV-sUN5Eb4VdmhB0BBJ3683_XfcLfTOluBJHzOSrEvkZ1Aa-MHvxO6QIBq4BP6LnVTRyPXTSEVtBI0d9AgVMoH-MbRxIsAvV_RpjQ4NSxIekpU96Ptb-AMZkAc8U9JABu3RODoHpFxBYKOP5QSvJ-sSfNJLWJbiiegru5EtJh_wISEdMuOSqDnVwuudUjYZjyZSPV63QNROpESKYzQeD8nnHejCBgBDq3h9X1Up7vPQj83mRurN9_2WW1vXajKSA",
} as const;

export function defaultProductImage(name: string, category?: string | null): string {
  const value = name.toLowerCase();
  if (value.includes("dress") || value.includes("silk")) return DEFAULT_PRODUCT_IMAGES.dress;
  if (value.includes("blazer") || value.includes("suit")) return DEFAULT_PRODUCT_IMAGES.blazer;
  if (value.includes("skirt")) return DEFAULT_PRODUCT_IMAGES.skirt;
  if (value.includes("jean") || value.includes("denim") || value.includes("trouser") || value.includes("pant")) return DEFAULT_PRODUCT_IMAGES.denim;
  if (value.includes("bag") || value.includes("tote")) return DEFAULT_PRODUCT_IMAGES.tote;
  if (value.includes("shoe") || value.includes("boot") || value.includes("loafer")) return DEFAULT_PRODUCT_IMAGES.shoes;
  if (value.includes("knit") || value.includes("cashmere") || value.includes("sweater")) return DEFAULT_PRODUCT_IMAGES.knitwear;
  if (value.includes("trench")) return DEFAULT_PRODUCT_IMAGES.trench;
  if (value.includes("coat") || value.includes("outerwear")) return DEFAULT_PRODUCT_IMAGES.coat;
  return defaultCategoryImage(category || name);
}

export function defaultCategoryImage(label: string): string {
  const key = label.toLowerCase();
  if (key.includes("shoe") || key.includes("footwear")) return DEFAULT_CATEGORY_IMAGES.shoes;
  if (key.includes("bag")) return DEFAULT_CATEGORY_IMAGES.bags;
  if (key.includes("accessor")) return DEFAULT_CATEGORY_IMAGES.accessories;
  if (key.includes("knit") || key.includes("cashmere")) return DEFAULT_CATEGORY_IMAGES.knitwear;
  if (key.includes("coat") || key.includes("outerwear") || key.includes("jacket") || key.includes("blazer")) return DEFAULT_CATEGORY_IMAGES.outerwear;
  if (key.includes("dress")) return DEFAULT_CATEGORY_IMAGES.dresses;
  if (key.includes("cloth") || key.includes("shirt") || key.includes("trouser")) return DEFAULT_CATEGORY_IMAGES.clothing;
  if (key.includes("women") || key.includes("woman")) return DEFAULT_CATEGORY_IMAGES.women;
  if (key.includes("men") || key.includes("man")) return DEFAULT_CATEGORY_IMAGES.men;
  return DEFAULT_PRODUCT_IMAGE;
}
