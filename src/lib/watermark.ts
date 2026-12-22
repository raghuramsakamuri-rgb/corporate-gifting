import "server-only";
import sharp from "sharp";
import { WATERMARK_PNG } from "./watermark-png";
import { PHOTO_VERSION, PHOTO_STYLES, PHOTO_WIDTHS, type PhotoStyle } from "./photo";

const mark = Buffer.from(WATERMARK_PNG, "base64");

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

/** Fetches a photo, resizes it and stamps the watermark into the pixels. */
export async function watermarked({ origin, width, style, ext }: NonNullable<ReturnType<typeof parsePhotoPath>>): Promise<Buffer | null> {
  const res = await fetch(origin, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!res.ok) return null;
  const { ratio, y, size } = PHOTO_STYLES[style];
  const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()))
    .rotate()
    .resize(ratio ? { width, height: Math.round(width / ratio), fit: "cover" } : { width, withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const w = Math.round(Math.min(info.width * size, info.height * 1.1));
  const stamp = await sharp(mark).resize({ width: w }).ensureAlpha().composite([{ input: Buffer.from([255, 255, 255, 158]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: "dest-in" }]).png().toBuffer({ resolveWithObject: true });
  const top = Math.max(0, Math.round(info.height * y - stamp.info.height / 2));
  const out = sharp(data).composite([{ input: stamp.data, top, left: Math.round((info.width - w) / 2) }]);
  return (ext === "jpg" ? out.flatten({ background: "#fff" }).jpeg({ quality: 80, mozjpeg: true }) : out.webp({ quality: 78 })).toBuffer();
}
