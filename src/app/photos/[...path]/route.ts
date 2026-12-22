import { parsePhotoPath, renderPhoto } from "@/lib/photo-file";

/** GET /photos/{version}/{width}/{style}/{source}/{file} — a public photo, cropped and resized. See src/lib/photo.ts. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const spec = parsePhotoPath((await params).path.map((p) => { try { return decodeURIComponent(p); } catch { return "%"; } }));
  if (!spec) return new Response("Not found", { status: 404 });
  const file = await renderPhoto(spec).catch((e) => { console.error("photo", spec.origin, e); return null; });
  if (!file) return new Response("Photo unavailable", { status: 502, headers: { "cache-control": "no-store" } });
  return new Response(new Uint8Array(file), {
    headers: { "content-type": spec.ext === "jpg" ? "image/jpeg" : "image/webp", "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" },
  });
}
