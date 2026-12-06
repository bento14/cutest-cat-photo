// Cutest Cat Photo Contest — entry program, v2 (fresh build, revised).
// Draws an ORIGINAL kitten portrait, "Milo peeking over a blanket",
// entirely in code and writes one PNG to /output/entry.png.
// No network, no external files, no copied art. Node 22, zero deps.
// Design: a big close-up face (the cat fills the frame), one ear flopped,
// paws draped over a sage blanket, a yarn ball, soft light — built for the
// judge's brief: cuteness first, then charm of the moment, picture quality,
// originality, warmth. Deterministic: no randomness, no time, no input.
// Revision notes (after viewing the first render): the blanket's fold arc
// read as stray wires, so it is now a soft shadow band; the ear fold was
// removed after it read as a separate piece floating above the ear — the
// tilted right ear alone gives the asymmetry; the paws are narrower with
// separated toe beans; the yarn ball is smaller with one smooth loose
// thread; the "O" in the name tag is a rounded outline; the chin shadow
// is stronger.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ------------------------------------------------------------------ PNG --
// Minimal hand-rolled PNG encoder: 8-bit RGB, zlib level 9, CRC32.
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let c = 0xffffffff;
  for (let i = 0; i < body.length; i++) c = CRC_TABLE[(c ^ body[i]) & 0xff] ^ (c >>> 8);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w: number, h: number, rgb: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (1 + w * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --------------------------------------------------------------- canvas --
// A 2x-supersampled RGB canvas with a small set of filled-shape painters.
type RGB = [number, number, number];

class Canvas {
  readonly w: number;
  readonly h: number;
  readonly ss = 2;
  private readonly bw: number;
  private readonly px: Uint8Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.bw = w * this.ss;
    this.px = new Uint8Array(this.bw * h * this.ss * 3);
  }

  /** Warm vertical gradient + a soft radial glow behind the portrait. */
  paintBackdrop(top: RGB, bottom: RGB, glow: RGB, gx: number, gy: number, gr: number): void {
    const bh = this.h * this.ss;
    for (let y = 0; y < bh; y++) {
      const t = y / bh;
      for (let x = 0; x < this.bw; x++) {
        const dx = x / this.ss - gx;
        const dy = y / this.ss - gy;
        const d = Math.sqrt(dx * dx + dy * dy) / gr;
        const g = d >= 1 ? 0 : (1 - d) * (1 - d) * 0.55;
        const i = (y * this.bw + x) * 3;
        this.px[i] = Math.round(top[0] + (bottom[0] - top[0]) * t + (glow[0] - top[0]) * g * 0.4);
        this.px[i + 1] = Math.round(top[1] + (bottom[1] - top[1]) * t + (glow[1] - top[1]) * g * 0.4);
        this.px[i + 2] = Math.round(top[2] + (bottom[2] - top[2]) * t + (glow[2] - top[2]) * g * 0.4);
      }
    }
  }

  private put(x: number, y: number, c: RGB, a: number): void {
    if (x < 0 || y < 0 || x >= this.bw || y >= this.h * this.ss) return;
    const i = (y * this.bw + x) * 3;
    this.px[i] = Math.round(this.px[i] + (c[0] - this.px[i]) * a);
    this.px[i + 1] = Math.round(this.px[i + 1] + (c[1] - this.px[i + 1]) * a);
    this.px[i + 2] = Math.round(this.px[i + 2] + (c[2] - this.px[i + 2]) * a);
  }

  disc(cx: number, cy: number, r: number, c: RGB, a = 1): void {
    const s = this.ss;
    const x0 = Math.max(0, Math.floor((cx - r) * s));
    const x1 = Math.min(this.bw - 1, Math.ceil((cx + r) * s));
    const y0 = Math.max(0, Math.floor((cy - r) * s));
    const y1 = Math.min(this.h * s - 1, Math.ceil((cy + r) * s));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) / s - cx;
        const dy = (y + 0.5) / s - cy;
        if (dx * dx + dy * dy <= r * r) this.put(x, y, c, a);
      }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
    const s = this.ss;
    const x0 = Math.max(0, Math.floor((cx - rx) * s));
    const x1 = Math.min(this.bw - 1, Math.ceil((cx + rx) * s));
    const y0 = Math.max(0, Math.floor((cy - ry) * s));
    const y1 = Math.min(this.h * s - 1, Math.ceil((cy + ry) * s));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = ((x + 0.5) / s - cx) / rx;
        const dy = ((y + 0.5) / s - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.put(x, y, c, a);
      }
  }

  poly(pts: [number, number][], c: RGB, a = 1): void {
    const s = this.ss;
    const ys = pts.map((p) => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys) * s));
    const y1 = Math.min(this.h * s - 1, Math.ceil(Math.max(...ys) * s));
    for (let y = y0; y <= y1; y++) {
      const yy = (y + 0.5) / s;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1p] = pts[i];
        const [x2, y2p] = pts[(i + 1) % pts.length];
        if ((y1p <= yy && y2p > yy) || (y2p <= yy && y1p > yy))
          xs.push(x1 + ((yy - y1p) / (y2p - y1p)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.floor(xs[k] * s));
        const xb = Math.min(this.bw - 1, Math.ceil(xs[k + 1] * s));
        for (let x = xa; x <= xb; x++) this.put(x, y, c, a);
      }
    }
  }

  /** Thick line drawn as a chain of discs. */
  stroke(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(len * this.ss));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.disc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, w / 2, c, a);
    }
  }

  arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGB, a = 1): void {
    let px = cx + r * Math.cos(a0);
    let py = cy + r * Math.sin(a0);
    for (let i = 1; i <= 64; i++) {
      const t = a0 + ((a1 - a0) * i) / 64;
      const x = cx + r * Math.cos(t);
      const y = cy + r * Math.sin(t);
      this.stroke(px, py, x, y, w, c, a);
      px = x;
      py = y;
    }
  }

  /** Box-downsample the supersampled buffer to final pixels. */
  toRgb(): Uint8Array {
    const out = new Uint8Array(this.w * this.h * 3);
    const n = this.ss * this.ss;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let sy = 0; sy < this.ss; sy++)
          for (let sx = 0; sx < this.ss; sx++) {
            const i = ((y * this.ss + sy) * this.bw + x * this.ss + sx) * 3;
            r += this.px[i];
            g += this.px[i + 1];
            b += this.px[i + 2];
          }
        const o = (y * this.w + x) * 3;
        out[o] = Math.round(r / n);
        out[o + 1] = Math.round(g / n);
        out[o + 2] = Math.round(b / n);
      }
    return out;
  }
}

// -------------------------------------------------------------- palette --
const C = {
  fur: [246, 165, 92] as RGB,
  furDark: [224, 123, 46] as RGB,
  furLight: [255, 214, 160] as RGB,
  cream: [255, 243, 224] as RGB,
  pink: [255, 150, 170] as RGB,
  pinkSoft: [255, 183, 197] as RGB,
  brown: [74, 44, 26] as RGB,
  nose: [235, 105, 130] as RGB,
  sage: [169, 198, 161] as RGB,
  sageLight: [201, 220, 194] as RGB,
  sageDark: [139, 171, 132] as RGB,
  yarn: [229, 138, 160] as RGB,
  yarnDark: [201, 106, 132] as RGB,
  gold: [245, 197, 66] as RGB,
  white: [255, 255, 255] as RGB,
};

// ------------------------------------------------------------ eye helper --
function paintEye(cv: Canvas, cx: number, cy: number, r: number): void {
  // Big glossy kitten eye: white, brown iris, dark pupil lifted slightly,
  // two sparkle highlights, a soft lid line and three tiny lashes.
  cv.disc(cx, cy, r, C.white, 1);
  cv.disc(cx, cy - 2, r * 0.8, [96, 58, 30], 1);
  cv.disc(cx, cy - 8, r * 0.38, [38, 20, 12], 1);
  cv.disc(cx - r * 0.3, cy - r * 0.32, r * 0.3, C.white, 1);
  cv.disc(cx + r * 0.28, cy + r * 0.3, r * 0.13, C.white, 0.95);
  cv.arc(cx, cy, r * 0.98, Math.PI * 1.08, Math.PI * 1.92, 6, C.brown, 0.85);
  cv.stroke(cx - r * 0.62, cy - r * 0.78, cx - r * 0.95, cy - r * 1.02, 5, C.brown, 1);
  cv.stroke(cx - r * 0.1, cy - r * 0.98, cx - r * 0.16, cy - r * 1.24, 5, C.brown, 1);
  cv.stroke(cx + r * 0.45, cy - r * 0.88, cx + r * 0.62, cy - r * 1.14, 5, C.brown, 1);
}

// ----------------------------------------------------------- heart helper --
function paintHeart(cv: Canvas, cx: number, cy: number, s: number, c: RGB, a: number): void {
  cv.disc(cx - s * 0.45, cy - s * 0.25, s * 0.52, c, a);
  cv.disc(cx + s * 0.45, cy - s * 0.25, s * 0.52, c, a);
  cv.poly([[cx - s * 0.95, cy - s * 0.05], [cx + s * 0.95, cy - s * 0.05], [cx, cy + s]], c, a);
}

// --------------------------------------------------------- caption helper --
// Tiny 5x7 stroke capitals for the name tag. Glyphs are short segment lists
// in grid units; drawn thick they read as friendly rounded lettering.
// The O is drawn as a rounded outline instead of segments.
const GLYPHS: Record<string, [number, number, number, number][]> = {
  M: [[0, 7, 0, 0], [0, 0, 2.5, 3.5], [2.5, 3.5, 5, 0], [5, 0, 5, 7]],
  I: [[2.5, 0, 2.5, 7], [0.5, 0, 4.5, 0], [0.5, 7, 4.5, 7]],
  L: [[0, 0, 0, 7], [0, 7, 5, 7]],
};

function paintCaption(cv: Canvas, text: string, cx: number, top: number, size: number, c: RGB): void {
  const gw = size * 0.72;
  const total = text.length * gw + (text.length - 1) * size * 0.3;
  let x = cx - total / 2;
  for (const ch of text) {
    if (ch === "O") {
      cv.arc(x + gw / 2, top + size / 2, size * 0.42, 0, Math.PI * 2, size * 0.15, c, 1);
    } else {
      for (const [x1, y1, x2, y2] of GLYPHS[ch] ?? []) {
        cv.stroke(x + (x1 / 5) * gw, top + (y1 / 7) * size, x + (x2 / 5) * gw, top + (y2 / 7) * size, size * 0.15, c, 1);
      }
    }
    x += gw + size * 0.3;
  }
}

// ------------------------------------------------------------------ scene --
function paintScene(cv: Canvas): void {
  // 1. Backdrop: warm cream-to-peach gradient, soft glow behind the head,
  //    a few pale bokeh dots far from the face (no clutter near the cat).
  cv.paintBackdrop([255, 240, 220], [255, 214, 168], [255, 250, 238], 512, 430, 560);
  for (const [x, y, r, a] of [
    [120, 160, 26, 0.14], [900, 150, 20, 0.12], [90, 540, 16, 0.12],
    [930, 500, 24, 0.14], [850, 330, 14, 0.1], [150, 690, 18, 0.1],
  ] as [number, number, number, number][]) {
    cv.disc(x, y, r, [255, 246, 220], a);
  }

  // 2. Blanket across the bottom third: sage body, a lighter folded cuff
  //    with a soft top curve, and a soft shadow band just under the cuff.
  cv.poly([[0, 1024], [0, 830], [1024, 830], [1024, 1024]], C.sage, 1);
  cv.ellipse(512, 812, 580, 62, C.sageLight, 1);
  cv.ellipse(512, 852, 520, 24, C.sageDark, 0.18);

  // 3. Yarn ball by the right paw, with wrapped threads and one loose
  //    thread curving smoothly toward the paw.
  cv.disc(772, 838, 40, C.yarn, 1);
  cv.arc(772, 838, 28, Math.PI * 0.15, Math.PI * 0.85, 5, C.yarnDark, 0.9);
  cv.arc(772, 838, 18, Math.PI * 1.15, Math.PI * 1.85, 5, C.yarnDark, 0.9);
  cv.arc(772, 838, 36, Math.PI * 1.3, Math.PI * 1.7, 4, C.yarnDark, 0.7);
  cv.stroke(738, 820, 708, 806, 4, C.yarnDark, 0.85);
  cv.stroke(708, 806, 684, 816, 4, C.yarnDark, 0.85);

  // 4. Ears: left ear upright, right ear tilted out (asymmetry = character).
  //    Pink inner ears, soft outlines.
  cv.poly([[268, 330], [302, 132], [436, 272]], C.fur, 1);
  cv.poly([[300, 310], [322, 192], [402, 264]], C.pink, 1);
  cv.poly([[664, 306], [716, 158], [800, 302]], C.fur, 1);
  cv.poly([[692, 288], [722, 198], [768, 284]], C.pink, 1);

  // 5. Head: big round face, cheek fluff, forehead stripes, and a soft
  //    shading crescent on the right edge for roundness.
  cv.disc(512, 472, 300, C.fur, 1);
  cv.disc(238, 566, 42, C.fur, 1);
  cv.disc(786, 566, 42, C.fur, 1);
  cv.disc(640, 470, 270, C.furDark, 0.1);
  cv.stroke(468, 232, 456, 288, 13, C.furDark, 0.8);
  cv.stroke(500, 224, 500, 284, 13, C.furDark, 0.8);
  cv.stroke(532, 232, 544, 288, 13, C.furDark, 0.8);
  // Soft chin shadow where the head meets the blanket.
  cv.ellipse(512, 740, 190, 42, C.brown, 0.12);

  // 6. Face, tilted a touch: left eye a little higher than the right.
  //    Cream muzzle, blush, huge glossy eyes, tiny nose, "w" mouth.
  cv.ellipse(514, 606, 132, 86, C.cream, 1);
  cv.ellipse(362, 604, 36, 24, C.pink, 0.45);
  cv.ellipse(668, 606, 36, 24, C.pink, 0.45);
  paintEye(cv, 400, 464, 62);
  paintEye(cv, 626, 478, 62);
  cv.poly([[490, 580], [538, 580], [514, 606]], C.nose, 1);
  cv.disc(514, 600, 8, C.nose, 1);
  cv.arc(514, 606, 26, Math.PI * 0.15, Math.PI * 0.85, 5, C.brown, 1);
  cv.arc(488, 618, 22, Math.PI * 0.1, Math.PI * 0.9, 5, C.brown, 1);
  cv.arc(540, 618, 22, Math.PI * 0.1, Math.PI * 0.9, 5, C.brown, 1);

  // 7. Whiskers: three per side, thin and slightly curved.
  for (const s of [-1, 1]) {
    cv.stroke(514 + s * 100, 596, 514 + s * 190, 576, 4, C.brown, 0.5);
    cv.stroke(514 + s * 102, 612, 514 + s * 196, 612, 4, C.brown, 0.5);
    cv.stroke(514 + s * 100, 628, 514 + s * 190, 648, 4, C.brown, 0.5);
  }

  // 8. Paws draped over the blanket cuff, narrower now, with separated
  //    toe beans so they read as paws, not plates.
  for (const px of [382, 642]) {
    cv.ellipse(px, 800, 58, 42, C.fur, 1);
    cv.ellipse(px, 800, 40, 26, C.furLight, 1);
    cv.disc(px - 22, 816, 7, C.pink, 0.95);
    cv.disc(px, 820, 8, C.pink, 0.95);
    cv.disc(px + 22, 816, 7, C.pink, 0.95);
    cv.ellipse(px, 806, 16, 10, C.pink, 0.9);
  }

  // 9. Name tag on the blanket, small and soft, with a tiny heart.
  paintCaption(cv, "MILO", 512, 946, 42, [90, 55, 30]);
  paintHeart(cv, 636, 966, 11, C.pink, 0.9);
}

// ------------------------------------------------------------------- main --
const SIZE = 1024;
const cv = new Canvas(SIZE, SIZE);
paintScene(cv);
const png = encodePng(SIZE, SIZE, cv.toRgb());
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png (${png.length} bytes, ${SIZE}x${SIZE})`);
