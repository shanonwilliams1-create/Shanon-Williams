// Generates simple placeholder PNG icons so the extension has a toolbar icon.
// Pure Node (zlib) PNG encoder — no image libraries required.
// Replace public/icons/*.png with real branded art before publishing.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../public/icons");
mkdirSync(outDir, { recursive: true });

const BG = [37, 99, 235]; // blue-600
const FG = [255, 255, 255]; // white mark

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (~c) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makePng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.32; // circle radius
  const barW = size * 0.12;
  const barH = size * 0.34;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter byte
    for (let x = 0; x < size; x++) {
      let [rr, gg, bb] = BG;
      // Draw a simple upward "step/arrow" mark: a vertical bar with a chevron.
      const inCircleRing =
        Math.abs(Math.hypot(x - cx, y - cy) - r) < size * 0.045;
      const inBar =
        Math.abs(x - cx) < barW / 2 && y > cy - barH / 2 && y < cy + barH / 2;
      const dx = Math.abs(x - cx);
      const inChevron =
        y > cy - barH / 2 - size * 0.02 &&
        y < cy - barH / 2 + size * 0.16 &&
        Math.abs(dx - (y - (cy - barH / 2 - size * 0.02))) < size * 0.05;
      if (inCircleRing || inBar || inChevron) [rr, gg, bb] = FG;
      const p = rowStart + 1 + x * 4;
      raw[p] = rr;
      raw[p + 1] = gg;
      raw[p + 2] = bb;
      raw[p + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) {
  writeFileSync(resolve(outDir, `icon${size}.png`), makePng(size));
}
console.log("Generated placeholder icons in public/icons/");
