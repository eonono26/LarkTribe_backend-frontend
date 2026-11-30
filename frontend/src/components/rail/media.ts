import { API_BASE_URL } from "@/lib/config";
import type { ProductListItem } from "@/lib/types";

export function abs(path?: string | null): string | null {
  if (!path) return null;
  if (/^(https?:|data:)/.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export const leadImage = (p: ProductListItem): string | null =>
  abs(p.image_url || p.image || p.images?.[0]?.image);
