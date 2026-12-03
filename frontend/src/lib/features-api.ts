import { getToken } from "./auth";
import { API_URL } from "./config";
import type { ProductListItem } from "./types";

async function req<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const j = await res.json();
      msg = typeof j === "string" ? j : j.detail || (Array.isArray(j) ? j[0] : Object.values(j)[0] as string) || msg;
      if (Array.isArray(msg)) msg = msg[0];
    } catch { /* keep default */ }
    throw new Error(String(msg));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface PublicConfig {
  logo_url: string;
  meta_pixel_id: string;
  tiktok_pixel_id: string;
  whatsapp_number: string;
  social: { instagram: string; facebook: string; tiktok: string };
  payments: { mpesa: boolean; card_providers: string[]; cod: boolean };
  features: { tryon: boolean; viewer_360: boolean; geolocation: boolean };
}

export interface TryOnLook {
  id: number;
  status: "pending" | "processing" | "done" | "failed";
  error: string;
  product: number;
  product_name: string;
  product_slug: string;
  color: string;
  outfit: { id: number; name: string; slug: string }[];
  result_url: string | null;
  is_saved: boolean;
  is_shared: boolean;
  share_path: string | null;
  created_at: string;
}

export interface OutfitTryOnJob {
  id: number; status: "pending" | "processing" | "done" | "failed";
  product_ids: number[]; product_names: string[]; result_urls: string[]; error: string; credits_used: number; created_at: string;
}

export interface TryOnConfig {
  enabled: boolean;
  provider: string;
  photorealistic: boolean;
  daily_limit: number;
  max_upload_mb: number;
  retention_days: number;
  privacy_notice: string;
}

export interface SizeRecommendation {
  size: string | null;
  alternatives?: string[];
  confidence?: "high" | "medium" | "low";
  in_stock?: boolean;
  reason: string;
  tip?: string;
  disclaimer: string;
}

export interface DeliveryQuote {
  distance_km: number | null;
  fee: number;
  standard_fee: number;
  free_shipping: boolean;
  eta: string;
  city: string | null;
  pickup_point: { id: number | null; name: string; address: string; city: string; distance_km: number | null; opening_hours: string } | null;
}

export const features = {
  recommendedForYou: (limit = 8) => req<ProductListItem[]>("/ai/recommended-for-you/?limit=" + limit),
  publicConfig: () => req<PublicConfig>("/integrations/public-config/"),

  // ---- virtual try-on
  tryOnConfig: () => req<TryOnConfig>("/tryon/config/"),
  tryOnAvatar: () => req<{ has_avatar: boolean; created_at: string | null; reuse_window_days: number }>("/tryon/avatar/"),
  tryOnCreate: (form: FormData) => req<TryOnLook>("/tryon/", { method: "POST", body: form }),
  tryOnGet: (id: number) => req<TryOnLook>(`/tryon/${id}/`),
  tryOnSave: (id: number, saved: boolean) => req<TryOnLook>(`/tryon/${id}/save/`, { method: "POST", body: JSON.stringify({ saved }) }),
  tryOnShare: (id: number, shared: boolean) => req<TryOnLook>(`/tryon/${id}/share/`, { method: "POST", body: JSON.stringify({ shared }) }),
  tryOnDelete: (id: number) => req<void>(`/tryon/${id}/`, { method: "DELETE" }),
  myLooks: () => req<TryOnLook[]>("/tryon/looks/"),
  sharedLook: (token: string) => req<TryOnLook>(`/tryon/shared/${token}/`),

  // ---- AI size guidance
  sizeRecommendation: (body: Record<string, unknown>) =>
    req<SizeRecommendation>("/ai/size-recommendation/", { method: "POST", body: JSON.stringify(body) }),

  // ---- location (only ever called after the shopper allows location)
  deliveryEstimate: (lat: number, lng: number, subtotal = 0) =>
    req<DeliveryQuote>(`/integrations/delivery-estimate/?lat=${lat}&lng=${lng}&subtotal=${subtotal}`),
  locationPing: (lat: number, lng: number) =>
    req<{ city: string | null }>("/integrations/location-ping/", { method: "POST", body: JSON.stringify({ lat, lng }) }),
  popularNear: (p: { city?: string; lat?: number; lng?: number }) => {
    const q = p.city ? `city=${encodeURIComponent(p.city)}` : `lat=${p.lat}&lng=${p.lng}`;
    return req<{ city: string | null; results: ProductListItem[] }>(`/integrations/popular-near/?${q}`);
  },

  // ---- LarkTribe Fashion Studio (additive APIs; existing catalogue/AR remain unchanged)
  studioConfig: () => req<{
    wardrobe: boolean; outfit_builder: boolean; catalogue_stylist: boolean;
    qr_product_discovery: boolean; curated_ar_scenes: boolean;
    multi_garment_ai_tryon: boolean; multi_garment_note: string; physical_rfid_mirror: boolean;
  }>("/fashion-studio/config/"),
  wardrobe: () => req<Array<{ id: number; product_id: number; color: string; note: string; product: ProductListItem }>>("/fashion-studio/wardrobe/"),
  wardrobeAdd: (product_id: number, color = "", note = "") =>
    req<{ id: number; product_id: number; color: string; note: string }>("/fashion-studio/wardrobe/", {
      method: "POST", body: JSON.stringify({ product_id, color, note }),
    }),
  wardrobeDelete: (id: number) => req<void>(`/fashion-studio/wardrobe/${id}/`, { method: "DELETE" }),
  outfits: () => req<Array<{ id: number; name: string; description: string; product_ids: number[]; is_public: boolean; share_token: string | null; products: ProductListItem[] }>>("/fashion-studio/outfits/"),
  outfitSave: (body: { name: string; description?: string; product_ids: number[]; is_public?: boolean }) =>
    req<{ id: number; name: string; products: ProductListItem[]; share_token: string | null }>("/fashion-studio/outfits/", {
      method: "POST", body: JSON.stringify(body),
    }),
  outfitDelete: (id: number) => req<void>(`/fashion-studio/outfits/${id}/`, { method: "DELETE" }),
  stylist: (body: { occasion?: string; category?: string; gender?: string; max_price?: number }) =>
    req<{ occasion: string; message: string; products: ProductListItem[]; disclaimer: string }>("/fashion-studio/stylist/", {
      method: "POST", body: JSON.stringify(body),
    }),
  outfitTryOnCreate: (form: FormData) => req<OutfitTryOnJob>("/fashion-studio/outfit-tryon/", { method: "POST", body: form }),
  outfitTryOnGet: (id: number) => req<OutfitTryOnJob>(`/fashion-studio/outfit-tryon/${id}/`),
  outfitTryOnJobs: () => req<OutfitTryOnJob[]>("/fashion-studio/outfit-tryon/jobs/"),
  sharedOutfit: (token: string) => req<{ id: number; name: string; description: string; products: ProductListItem[] }>(
    `/fashion-studio/outfits/shared/${token}/`
  ),
  arSceneQrUrl: (slug: string) => `${API_URL}/fashion-studio/ar/scenes/${encodeURIComponent(slug)}/qr.svg`,
  arScenes: (marker?: string) => req<Array<{ id: number; title: string; slug: string; description: string; product_id: number | null; product_slug?: string | null; marker_code: string; model_url: string; video_url: string; poster_url: string; model_usdz_url: string; cta_label: string }>>(
    `/fashion-studio/ar/scenes/${marker ? `?marker=${encodeURIComponent(marker)}` : ""}`
  ),
  qrResolve: (code: string) => req<{ type: "product" | "ar_scene"; product?: ProductListItem; product_url?: string; ar_available?: boolean; scene?: { id: number; title: string; slug: string; description: string; product_slug?: string | null; model_url: string; model_usdz_url: string; video_url: string; poster_url: string; cta_label: string; marker_code: string } }>(
    `/fashion-studio/qr/resolve/?code=${encodeURIComponent(code)}`
  ),
  studioProducts: () => req<{ results: ProductListItem[]; count?: number }>("/catalog/products/?page_size=100&ordering=-updated_at"),
  studioSearch: (query: string) => req<{ results: ProductListItem[] }>(
    `/catalog/products/?search=${encodeURIComponent(query)}&page_size=12`
  ),

  // ---- card payments
  payWithCard: (orderNumber: string, provider?: string) =>
    req<{ payment: { status: string; redirect_url?: string; message?: string } }>(`/orders/${orderNumber}/pay/card/`, {
      method: "POST", body: JSON.stringify(provider ? { card_provider: provider } : {}),
    }),
  verifyCard: (orderNumber: string) =>
    req<{ order_status: string; payment_status: string; message: string }>(`/orders/${orderNumber}/card/verify/`, { method: "POST" }),
};
