// Rebuilds the site icons from scripts/icon.svg. Run after changing the logo: node scripts/make-icons.mjs
// Google Search does not show SVG icons, so the site serves PNG and ICO copies.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync(new URL("./icon.svg", import.meta.url));
const png = (size) => sharp(svg, { density: (72 * size) / 40 }).resize(size, size).png().toBuffer();
const save = (path, data) => writeFileSync(new URL(`../${path}`, import.meta.url), data);

save("src/app/icon.png", await png(192));
save("public/icon-512.png", await png(512));

// An .ico file is a short directory followed by the PNG images.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(png));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(size, at);
  head.writeUInt8(size, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(images[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
save("src/app/favicon.ico", Buffer.concat([head, ...images]));
