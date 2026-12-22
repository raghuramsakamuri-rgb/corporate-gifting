/** Public photos are served through /photos/…, which crops and resizes them. The files are cached
 *  for good, so raise the version when the output changes. */
export const PHOTO_VERSION = "v2";
export const PHOTO_WIDTHS = [160, 700, 900, 1200, 1600] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];
/** Crop as width / height; null keeps the photo's own shape. */
export const PHOTO_STYLES = {
  product: 4 / 3,
  /** Catalogue cards and product pages: every product photo is square. */
  square: 1,
  tile: 4 / 3,
  hero: 1,
  scene: null,
} as const;
export type PhotoStyle = keyof typeof PHOTO_STYLES;

const STORAGE = "/storage/v1/object/public/";

/** Address on our site for a stored photo URL. Anything we don't host or recognise is returned unchanged. */
export function photo(url: string, width: PhotoWidth = 900, style: PhotoStyle = "scene", ext: "webp" | "jpg" = "webp"): string {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  const base = `/photos/${PHOTO_VERSION}/${width}/${style}`;
  if (u.hostname === "images.unsplash.com" && /^\/photo-[\w-]+$/.test(u.pathname)) return `${base}/u${u.pathname}.${ext}`;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && u.origin === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin && u.pathname.startsWith(STORAGE))
    return `${base}/s/${u.pathname.slice(STORAGE.length)}.${ext}`;
  return url;
}
