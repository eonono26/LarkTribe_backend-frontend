import { API_URL } from "@/lib/config";

const MAX_BYTES = 300 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "model/gltf-binary",
  "model/gltf+json",
  "application/octet-stream",
  "application/json",
  "model/vnd.usdz+zip",
  "model/usdz",
]);

function allowed(url: URL): boolean {
  let apiOrigin = "";
  try { apiOrigin = new URL(API_URL).origin; } catch { /* invalid config */ }
  if (url.origin === apiOrigin) return true;
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return false;
  return true;
}

/** Same-origin, bounded proxy for GLB/glTF and USDZ assets used by product viewers and AR. */
export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("u");
  if (!raw) return new Response("missing u", { status: 400 });

  let target: URL;
  try { target = new URL(raw); } catch { return new Response("bad url", { status: 400 }); }
  if (!allowed(target)) return new Response("forbidden", { status: 403 });

  try {
    const response = await fetch(target.toString(), { redirect: "error", next: { revalidate: 3600 } });
    const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const isUsdzZip = target.pathname.toLowerCase().endsWith(".usdz") && contentType === "application/zip";
    if (!response.ok || (!ALLOWED_TYPES.has(contentType) && !isUsdzZip)) {
      return new Response("not a supported 3D asset", { status: 404 });
    }
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > MAX_BYTES) return new Response("asset too large", { status: 413 });
    if (!response.body) return new Response("empty 3D asset", { status: 502 });

    // Stream large models to the browser rather than buffering them in the
    // Next.js server process, while enforcing the cap if length is unknown.
    let transferred = 0;
    const boundedBody = response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        transferred += chunk.byteLength;
        if (transferred > MAX_BYTES) {
          controller.error(new Error("asset too large"));
          return;
        }
        controller.enqueue(chunk);
      },
    }));
    const headers = new Headers({
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    if (declaredLength) headers.set("Content-Length", String(declaredLength));
    return new Response(boundedBody, { headers });
  } catch {
    return new Response("upstream error", { status: 502 });
  }
}
