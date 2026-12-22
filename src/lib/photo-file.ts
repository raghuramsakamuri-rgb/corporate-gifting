import "server-only";
import sharp from "sharp";
import { PHOTO_VERSION, PHOTO_STYLES, PHOTO_WIDTHS, type PhotoStyle } from "./photo";

/** Original address for the path after /photos/, or null when it isn't one we issue. */
export function parsePhotoPath(path: string[]) {
  const [version, w, style, source, ...rest] = path;
  const width = Number(w);
  if (version !== PHOTO_VERSION || !(PHOTO_WIDTHS as readonly number[]).includes(width) || !Object.hasOwn(PHOTO_STYLES, style ?? "") || !rest.length) return null;
  if (rest.some((p) => !p || p === "." || p === ".." || /[\\/%?#]/.test(p))) return null;
  const file = rest.join("/").match(/^(.+)\.(webp|jpg)$/);
  if (!file) return null;
  const [, name, ext] = file;
  let origin: string;
  if (source === "u" && /^photo-[\w-]+$/.test(name)) origin = `https://images.unsplash.com/${name}?fm=jpg&q=85&fit=max&w=${width}`;
  else if (source === "s" && process.env.NEXT_PUBLIC_SUPABASE_URL) origin = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${name.split("/").map(encodeURIComponent).join("/")}`;
  else return null;
  return { origin, width, style: style as PhotoStyle, ext: ext as "webp" | "jpg" };
}

/** Fetches a photo, then crops and resizes it. */
export async function renderPhoto({ origin, width, style, ext }: NonNullable<ReturnType<typeof parsePhotoPath>>): Promise<Buffer | null> {
  const res = await fetch(origin, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!res.ok) return null;
  const ratio = PHOTO_STYLES[style];
  const out = sharp(Buffer.from(await res.arrayBuffer()))
    .rotate()
    .resize(ratio ? { width, height: Math.round(width / ratio), fit: "cover" } : { width, withoutEnlargement: true });
  return (ext === "jpg" ? out.flatten({ background: "#fff" }).jpeg({ quality: 80, mozjpeg: true }) : out.webp({ quality: 78 })).toBuffer();
}
