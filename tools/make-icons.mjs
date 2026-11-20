// Generates the PWA PNG icons with no dependencies (rasterizes geometry and
// encodes PNG via zlib). Run:  node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(outDir, { recursive: true });

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** Paint the icon in unit space [-1, 1]; returns [r,g,b,a]. */
function shade(u, v, starScale, rounded) {
  // rounded-square background (or full bleed for maskable)
  if (rounded) {
    const r = 0.36, ax = Math.max(Math.abs(u) - (1 - r), 0), ay = Math.max(Math.abs(v) - (1 - r), 0);
    if (Math.hypot(ax, ay) > r) return [0, 0, 0, 0];
  }
  const t = Math.min(1, Math.hypot(u, v + 0.3) / 1.6);
  let col = mix([138, 59, 74], [11, 8, 32], t);
  // moon
  if (Math.hypot(u - 0.45, v + 0.45) < 0.32) col = [255, 225, 170];
  // tomato monster behind star (lower-left)
  const tx = u + 0.42, ty = v - 0.42;
  if (Math.hypot(tx * 0.95, ty) < 0.34) {
    col = [230, 57, 70];
    if (Math.hypot(tx + 0.12, ty + 0.05) < 0.07 || Math.hypot(tx - 0.12, ty + 0.05) < 0.07) col = [255, 255, 255];
    if (Math.hypot(tx + 0.1, ty + 0.03) < 0.035 || Math.hypot(tx - 0.14, ty + 0.03) < 0.035) col = [17, 17, 17];
  }
  // shuriken
  const s = starScale, pts = [];
  const rot = 0.35;
  for (let i = 0; i < 8; i++) {
    const r = (i % 2 === 0 ? 0.72 : 0.22) * s;
    const a = (i / 8) * Math.PI * 2 + rot;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  if (inPoly(u, v, pts)) {
    const lit = (u * 0.6 - v * 0.8) / s;
    col = mix([156, 163, 175], [243, 244, 246], Math.max(0, Math.min(1, 0.5 + lit)));
    if (Math.hypot(u, v) < 0.1 * s) col = [31, 41, 55];
  }
  return [...col, 255];
}

function render(size, { starScale = 1, rounded = true } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 3; // supersampling
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const u = ((x + (sx + 0.5) / SS) / size) * 2 - 1;
        const v = ((y + (sy + 0.5) / SS) / size) * 2 - 1;
        const c = shade(u, v, starScale, rounded);
        acc[0] += c[0] * c[3]; acc[1] += c[1] * c[3]; acc[2] += c[2] * c[3]; acc[3] += c[3];
      }
      const i = (y * size + x) * 4;
      const a = acc[3];
      buf[i] = a ? acc[0] / a : 0; buf[i + 1] = a ? acc[1] / a : 0; buf[i + 2] = a ? acc[2] / a : 0;
      buf[i + 3] = a / (SS * SS);
    }
  }
  return png(size, buf);
}

writeFileSync(join(outDir, 'icon-192.png'), render(192));
writeFileSync(join(outDir, 'icon-512.png'), render(512));
// maskable: full-bleed background, artwork inside the 80% safe zone
writeFileSync(join(outDir, 'maskable-512.png'), render(512, { starScale: 0.8, rounded: false }));
console.log('icons written to', outDir);
