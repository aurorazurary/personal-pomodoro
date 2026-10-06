// Generates build/icon.png (512×512), the desktop app icon: a dusty-blue disc (the app's focus
// colour) with a white "timer ring" arc, like the progress ring on the timer page.
// Pure Node (zlib) so no image library is needed. electron-builder turns it into icon.ico.
//
//   node scripts/make-icon.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const SIZE = 512;
const SS = 4; // supersampling per axis for smooth edges

const C = SIZE / 2;
const DISC_R = 240;
const RING_R = 150; // ring centre-line radius
const RING_W = 34; // ring thickness
const ARC_START = -Math.PI / 2; // 12 o'clock
const ARC_SWEEP = Math.PI * 1.5; // three quarters, clockwise

const top = [0x6b, 0x9a, 0xc4]; // lighter blue at the top
const bottom = [0x45, 0x72, 0x9b]; // deeper blue at the bottom
const white = [0xff, 0xff, 0xff];
const track = [0xff, 0xff, 0xff, 0.28]; // faint full ring under the arc

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function inArc(x, y) {
  const dx = x - C;
  const dy = y - C;
  const r = Math.hypot(dx, dy);
  if (Math.abs(r - RING_R) > RING_W / 2) return { ring: false, arc: false };
  let a = Math.atan2(dy, dx) - ARC_START; // clockwise from 12 o'clock (y points down)
  a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return { ring: true, arc: a <= ARC_SWEEP };
}

function inCap(x, y) {
  // Rounded ends of the arc.
  const ends = [ARC_START, ARC_START + ARC_SWEEP].map((a) => [C + RING_R * Math.cos(a), C + RING_R * Math.sin(a)]);
  return ends.some(([ex, ey]) => Math.hypot(x - ex, y - ey) <= RING_W / 2);
}

/** Colour of one sub-sample as [r, g, b, a] with a in 0..1. */
function sample(x, y) {
  if (Math.hypot(x - C, y - C) > DISC_R) return [0, 0, 0, 0];
  let colour = mix(top, bottom, y / SIZE);
  const { ring, arc } = inArc(x, y);
  if (ring) colour = mix(colour, track.slice(0, 3), track[3]);
  if (arc || inCap(x, y)) colour = white;
  // Small dot at the centre, like a clock hub.
  if (Math.hypot(x - C, y - C) <= 18) colour = white;
  return [...colour, 1];
}

const rows = [];
for (let py = 0; py < SIZE; py++) {
  const row = Buffer.alloc(1 + SIZE * 4); // filter byte + RGBA
  for (let px = 0; px < SIZE; px++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const [cr, cg, cb, ca] = sample(px + (sx + 0.5) / SS, py + (sy + 0.5) / SS);
        r += cr * ca; g += cg * ca; b += cb * ca; a += ca;
      }
    }
    const n = SS * SS;
    const o = 1 + px * 4;
    row[o] = a ? Math.round(r / a) : 0;
    row[o + 1] = a ? Math.round(g / a) : 0;
    row[o + 2] = a ? Math.round(b / a) : 0;
    row[o + 3] = Math.round((a / n) * 255);
  }
  rows.push(row);
}

// Minimal PNG encoder.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "build", "icon.png");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`Wrote ${out} (${png.length} bytes)`);
