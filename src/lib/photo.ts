/** Public photos are served through /photos/…, which stamps the ARV Gifting & Co watermark
 *  into the file itself. Raise the version if the watermark design changes. */
export const PHOTO_VERSION = "v1";
export const PHOTO_WIDTHS = [160, 700, 900, 1200, 1600] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];
/** Crop (width / height), where the middle of the mark sits (0 top, 1 bottom) and its share of the width. */
export const PHOTO_STYLES = {
  product: { ratio: 4 / 3, y: 0.9, size: 0.46 },
  /** Catalogue cards and product pages: every product photo is square. */
  square: { ratio: 1, y: 0.93, size: 0.42 },
  /** Titles cover the lower half, so the mark goes at the top. */
  tile: { ratio: 4 / 3, y: 0.16, size: 0.42 },
  /** The arch photo on the home page: this band is clear of the two photos laid over it. */
  hero: { ratio: 1, y: 0.685, size: 0.6 },
  /** Keeps the photo's own shape; the middle survives any banner crop. */
  scene: { ratio: null, y: 0.5, size: 0.46 },
} as const;
export type PhotoStyle = keyof typeof PHOTO_STYLES;

const STORAGE = "/storage/v1/object/public/";

/** Watermarked address for a stored photo URL. Anything we don't host or recognise is returned unchanged. */
export function photo(url: string, width: PhotoWidth = 900, style: PhotoStyle = "scene", ext: "webp" | "jpg" = "webp"): string {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  const base = `/photos/${PHOTO_VERSION}/${width}/${style}`;
  if (u.hostname === "images.unsplash.com" && /^\/photo-[\w-]+$/.test(u.pathname)) return `${base}/u${u.pathname}.${ext}`;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && u.origin === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin && u.pathname.startsWith(STORAGE))
    return `${base}/s/${u.pathname.slice(STORAGE.length)}.${ext}`;
  return url;
}
