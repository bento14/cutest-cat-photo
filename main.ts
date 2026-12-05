// Cutest Cat Photo Contest — entry program (v2).
// Draws an ORIGINAL cute cartoon kitten, "Milo", entirely in code and writes
// one PNG to /output/entry.png. No network, no external files, no copied art.
// Architecture: the picture is described as a list of shape operations
// (a tiny scene graph) which a small rasteriser then executes; the PNG writer
// is a minimal hand-rolled encoder (zlib + CRC32). Node 22, zero deps.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ================================================================ PNG ====
function makeCrcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}
const CRC = makeCrcTable();

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let c = 0xffffffff;
  for (let i = 0; i < body.length; i++) c = CRC[(c ^ body[i]) & 0xff] ^ (c >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([head, body, tail]);
}

function writePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8-bit
  header[9] = 2; // RGB
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // no filter
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ============================================================= raster ====
type RGB = [number, number, number];
type Op =
  | { kind: "disc"; cx: number; cy: number; r: number; c: RGB; a: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; c: RGB; a: number }
  | { kind: "poly"; pts: [number, number][]; c: RGB; a: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; w: number; c: RGB; a: number }
  | { kind: "arc"; cx: number; cy: number; r: number; a0: number; a1: number; w: number; c: RGB; a: number };

class Raster {
  readonly w: number;
  readonly h: number;
  readonly ss: number;
  private readonly px: Uint8Array; // supersampled RGB buffer
  private readonly bw: number;

  constructor(w: number, h: number, ss = 2) {
    this.w = w;
    this.h = h;
    this.ss = ss;
    this.bw = w * ss;
    this.px = new Uint8Array(w * ss * h * ss * 3);
  }

  fillVertical(top: RGB, bottom: RGB): void {
    const bh = this.h * this.ss;
    for (let y = 0; y < bh; y++) {
      const t = y / bh;
      const r = Math.round(top[0] + (bottom[0] - top[0]) * t);
      const g = Math.round(top[1] + (bottom[1] - top[1]) * t);
      const b = Math.round(top[2] + (bottom[2] - top[2]) * t);
      for (let x = 0; x < this.bw; x++) {
        const i = (y * this.bw + x) * 3;
        this.px[i] = r;
        this.px[i + 1] = g;
        this.px[i + 2] = b;
      }
    }
  }

  private blend(x: number, y: number, c: RGB, a: number): void {
    if (x < 0 || y < 0 || x >= this.bw || y >= this.h * this.ss) return;
    const i = (y * this.bw + x) * 3;
    this.px[i] = Math.round(this.px[i] + (c[0] - this.px[i]) * a);
    this.px[i + 1] = Math.round(this.px[i + 1] + (c[1] - this.px[i + 1]) * a);
    this.px[i + 2] = Math.round(this.px[i + 2] + (c[2] - this.px[i + 2]) * a);
  }

  private discOp(o: Extract<Op, { kind: "disc" }>): void {
    const s = this.ss;
    const x0 = Math.max(0, Math.floor((o.cx - o.r) * s));
    const x1 = Math.min(this.bw - 1, Math.ceil((o.cx + o.r) * s));
    const y0 = Math.max(0, Math.floor((o.cy - o.r) * s));
    const y1 = Math.min(this.h * s - 1, Math.ceil((o.cy + o.r) * s));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) / s - o.cx;
        const dy = (y + 0.5) / s - o.cy;
        if (dx * dx + dy * dy <= o.r * o.r) this.blend(x, y, o.c, o.a);
      }
  }

  private ellipseOp(o: Extract<Op, { kind: "ellipse" }>): void {
    const s = this.ss;
    const x0 = Math.max(0, Math.floor((o.cx - o.rx) * s));
    const x1 = Math.min(this.bw - 1, Math.ceil((o.cx + o.rx) * s));
    const y0 = Math.max(0, Math.floor((o.cy - o.ry) * s));
    const y1 = Math.min(this.h * s - 1, Math.ceil((o.cy + o.ry) * s));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = ((x + 0.5) / s - o.cx) / o.rx;
        const dy = ((y + 0.5) / s - o.cy) / o.ry;
        if (dx * dx + dy * dy <= 1) this.blend(x, y, o.c, o.a);
      }
  }

  private polyOp(o: Extract<Op, { kind: "poly" }>): void {
    const s = this.ss;
    const pts = o.pts;
    const ys = pts.map((p) => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys) * s));
    const y1 = Math.min(this.h * s - 1, Math.ceil(Math.max(...ys) * s));
    for (let y = y0; y <= y1; y++) {
      const yy = (y + 0.5) / s;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1p] = pts[i];
        const [x2, y2p] = pts[(i + 1) % pts.length];
        if ((y1p <= yy && y2p > yy) || (y2p <= yy && y1p > yy)) {
          xs.push(x1 + ((yy - y1p) / (y2p - y1p)) * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.floor(xs[k] * s));
        const xb = Math.min(this.bw - 1, Math.ceil(xs[k + 1] * s));
        for (let x = xa; x <= xb; x++) this.blend(x, y, o.c, o.a);
      }
    }
  }

  private lineOp(o: Extract<Op, { kind: "line" }>): void {
    const len = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
    const steps = Math.max(1, Math.ceil(len * this.ss));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.discOp({
        kind: "disc",
        cx: o.x1 + (o.x2 - o.x1) * t,
        cy: o.y1 + (o.y2 - o.y1) * t,
        r: o.w / 2,
        c: o.c,
        a: o.a,
      });
    }
  }

  private arcOp(o: Extract<Op, { kind: "arc" }>): void {
    let px = o.cx + o.r * Math.cos(o.a0);
    let py = o.cy + o.r * Math.sin(o.a0);
    for (let i = 1; i <= 48; i++) {
      const a = o.a0 + ((o.a1 - o.a0) * i) / 48;
      const x = o.cx + o.r * Math.cos(a);
      const y = o.cy + o.r * Math.sin(a);
      this.lineOp({ kind: "line", x1: px, y1: py, x2: x, y2: y, w: o.w, c: o.c, a: o.a });
      px = x;
      py = y;
    }
  }

  run(ops: Op[]): void {
    for (const o of ops) {
      if (o.kind === "disc") this.discOp(o);
      else if (o.kind === "ellipse") this.ellipseOp(o);
      else if (o.kind === "poly") this.polyOp(o);
      else if (o.kind === "line") this.lineOp(o);
      else this.arcOp(o);
    }
  }

  /** Box-downsample the supersampled buffer to the final image. */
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

// ============================================================ palette ====
const PAL = {
  fur: [246, 165, 92] as RGB,
  furDark: [232, 137, 59] as RGB,
  furLight: [255, 214, 160] as RGB,
  cream: [255, 243, 224] as RGB,
  pink: [255, 150, 170] as RGB,
  pinkSoft: [255, 183, 197] as RGB,
  brown: [74, 44, 26] as RGB,
  nose: [235, 105, 130] as RGB,
  red: [214, 69, 77] as RGB,
  gold: [245, 197, 66] as RGB,
  white: [255, 255, 255] as RGB,
};

// ===================================================== scene helpers ====
function heartOps(cx: number, cy: number, s: number, c: RGB, a: number): Op[] {
  return [
    { kind: "disc", cx: cx - s * 0.45, cy: cy - s * 0.25, r: s * 0.52, c, a },
    { kind: "disc", cx: cx + s * 0.45, cy: cy - s * 0.25, r: s * 0.52, c, a },
    {
      kind: "poly",
      pts: [
        [cx - s * 0.95, cy - s * 0.05],
        [cx + s * 0.95, cy - s * 0.05],
        [cx, cy + s],
      ],
      c,
      a,
    },
  ];
}

function eyeOps(cx: number, cy: number, r: number): Op[] {
  const ops: Op[] = [
    { kind: "disc", cx, cy, r, c: PAL.white, a: 1 },
    { kind: "disc", cx, cy, r: r * 0.82, c: PAL.brown, a: 1 },
    { kind: "disc", cx: cx - r * 0.18, cy: cy - r * 0.2, r: r * 0.34, c: PAL.white, a: 1 },
    { kind: "disc", cx: cx + r * 0.3, cy: cy + r * 0.32, r: r * 0.14, c: PAL.white, a: 0.9 },
    // Lashes fanning off the top of the eye.
    { kind: "line", x1: cx - r * 0.75, y1: cy - r * 0.75, x2: cx - r * 1.05, y2: cy - r * 1.0, w: 5, c: PAL.brown, a: 1 },
    { kind: "line", x1: cx - r * 0.3, y1: cy - r * 0.95, x2: cx - r * 0.4, y2: cy - r * 1.22, w: 5, c: PAL.brown, a: 1 },
    { kind: "line", x1: cx + r * 0.3, y1: cy - r * 0.95, x2: cx + r * 0.42, y2: cy - r * 1.22, w: 5, c: PAL.brown, a: 1 },
  ];
  return ops;
}

// A tiny stroke font (5 x 7 grid) for the name caption. Each glyph is a list
// of line segments in grid units; drawn thick, it reads as friendly lettering.
const GLYPHS: Record<string, [number, number, number, number][]> = {
  M: [[0, 7, 0, 0], [0, 0, 2.5, 3.5], [2.5, 3.5, 5, 0], [5, 0, 5, 7]],
  I: [[2.5, 0, 2.5, 7], [0.5, 0, 4.5, 0], [0.5, 7, 4.5, 7]],
  L: [[0, 0, 0, 7], [0, 7, 5, 7]],
  O: [[0, 3.5, 0, 1.5], [1.5, 0, 3.5, 0], [5, 1.5, 5, 5.5], [3.5, 7, 1.5, 7]],
};

function captionOps(text: string, cx: number, top: number, size: number, c: RGB): Op[] {
  const ops: Op[] = [];
  const gw = size * 0.72; // glyph advance width
  const gh = size;
  const total = text.length * gw + (text.length - 1) * size * 0.3;
  let x = cx - total / 2;
  for (const ch of text) {
    // O gets a rounded treatment: an ellipse outline instead of segments.
    if (ch === "O") {
      ops.push({
        kind: "arc",
        cx: x + gw / 2,
        cy: top + gh / 2,
        r: gh * 0.42,
        a0: 0,
        a1: Math.PI * 2,
        w: size * 0.14,
        c,
        a: 1,
      });
    } else {
      for (const [x1, y1, x2, y2] of GLYPHS[ch] ?? []) {
        ops.push({
          kind: "line",
          x1: x + (x1 / 5) * gw,
          y1: top + (y1 / 7) * gh,
          x2: x + (x2 / 5) * gw,
          y2: top + (y2 / 7) * gh,
          w: size * 0.14,
          c,
          a: 1,
        });
      }
    }
    x += gw + size * 0.3;
  }
  return ops;
}

// ============================================================== scene ====
function buildScene(): Op[] {
  const ops: Op[] = [];

  // Name caption up top, with a little heart.
  ops.push(...captionOps("MILO", 450, 34, 46, PAL.brown));
  ops.push(...heartOps(560, 58, 11, PAL.pink, 0.9));

  // Floating hearts and sparkles.
  for (const [x, y, s] of [
    [120, 170, 14], [800, 150, 11], [95, 640, 12], [815, 620, 13],
    [180, 800, 10], [740, 810, 10], [170, 105, 9],
  ] as [number, number, number][]) {
    ops.push(...heartOps(x, y, s, PAL.pinkSoft, 0.55));
  }
  for (const [x, y] of [[150, 330], [760, 330], [90, 470], [815, 470]] as [number, number][]) {
    ops.push({ kind: "disc", cx: x, cy: y, r: 5, c: PAL.furLight, a: 0.7 });
  }

  // Ears (behind the head), with pink inner ears.
  const ear = (pts: [number, number][], inner: [number, number][]): void => {
    ops.push({ kind: "poly", pts, c: PAL.fur, a: 1 });
    for (let i = 0; i < pts.length; i++) {
      ops.push({ kind: "line", x1: pts[i][0], y1: pts[i][1], x2: pts[(i + 1) % pts.length][0], y2: pts[(i + 1) % pts.length][1], w: 52, c: PAL.fur, a: 1 });
      ops.push({ kind: "disc", cx: pts[i][0], cy: pts[i][1], r: 26, c: PAL.fur, a: 1 });
    }
    ops.push({ kind: "poly", pts: inner, c: PAL.pink, a: 1 });
    for (let i = 0; i < inner.length; i++) {
      ops.push({ kind: "line", x1: inner[i][0], y1: inner[i][1], x2: inner[(i + 1) % inner.length][0], y2: inner[(i + 1) % inner.length][1], w: 36, c: PAL.pink, a: 1 });
      ops.push({ kind: "disc", cx: inner[i][0], cy: inner[i][1], r: 18, c: PAL.pink, a: 1 });
    }
  };
  ear([[262, 305], [296, 138], [412, 268]], [[292, 288], [312, 196], [384, 264]]);
  ear([[638, 305], [604, 138], [488, 268]], [[608, 288], [588, 196], [516, 264]]);

  // Body and paws at the bottom of the frame.
  ops.push({ kind: "ellipse", cx: 450, cy: 880, rx: 275, ry: 190, c: PAL.fur, a: 1 });
  ops.push({ kind: "ellipse", cx: 450, cy: 880, rx: 200, ry: 140, c: PAL.furLight, a: 0.85 });
  for (const px of [345, 555]) {
    ops.push({ kind: "ellipse", cx: px, cy: 838, rx: 78, ry: 52, c: PAL.fur, a: 1 });
    ops.push({ kind: "ellipse", cx: px, cy: 838, rx: 52, ry: 32, c: PAL.furLight, a: 1 });
    ops.push({ kind: "line", x1: px, y1: 812, x2: px, y2: 862, w: 4, c: PAL.furDark, a: 0.6 });
  }

  // Head, cheek fluff, forehead stripes.
  ops.push({ kind: "disc", cx: 450, cy: 470, r: 252, c: PAL.fur, a: 1 });
  ops.push({ kind: "disc", cx: 252, cy: 560, r: 46, c: PAL.fur, a: 1 });
  ops.push({ kind: "disc", cx: 648, cy: 560, r: 46, c: PAL.fur, a: 1 });
  for (const [x1, y1, x2, y2] of [
    [420, 238, 408, 292], [450, 230, 450, 288], [480, 238, 492, 292],
  ] as [number, number, number, number][]) {
    ops.push({ kind: "line", x1, y1, x2, y2, w: 13, c: PAL.furDark, a: 0.85 });
  }

  // Muzzle, blush, big glossy eyes, nose and mouth.
  ops.push({ kind: "ellipse", cx: 450, cy: 565, rx: 118, ry: 78, c: PAL.cream, a: 1 });
  ops.push({ kind: "ellipse", cx: 296, cy: 560, rx: 34, ry: 22, c: PAL.pink, a: 0.5 });
  ops.push({ kind: "ellipse", cx: 604, cy: 560, rx: 34, ry: 22, c: PAL.pink, a: 0.5 });
  ops.push(...eyeOps(358, 448, 54));
  ops.push(...eyeOps(542, 448, 54));
  ops.push({ kind: "poly", pts: [[428, 522], [472, 522], [450, 546]], c: PAL.nose, a: 1 });
  ops.push({ kind: "disc", cx: 450, cy: 544, r: 9, c: PAL.nose, a: 1 }); // soften the nose tip only
  ops.push({ kind: "arc", cx: 450, cy: 548, r: 26, a0: Math.PI * 0.15, a1: Math.PI * 0.85, w: 5, c: PAL.brown, a: 1 });
  ops.push({ kind: "arc", cx: 424, cy: 560, r: 22, a0: Math.PI * 0.1, a1: Math.PI * 0.9, w: 5, c: PAL.brown, a: 1 });
  ops.push({ kind: "arc", cx: 476, cy: 560, r: 22, a0: Math.PI * 0.1, a1: Math.PI * 0.9, w: 5, c: PAL.brown, a: 1 });

  // Whiskers.
  for (const s of [-1, 1]) {
    ops.push({ kind: "line", x1: 450 + s * 95, y1: 545, x2: 450 + s * 195, y2: 525, w: 4, c: PAL.brown, a: 0.55 });
    ops.push({ kind: "line", x1: 450 + s * 95, y1: 560, x2: 450 + s * 200, y2: 560, w: 4, c: PAL.brown, a: 0.55 });
    ops.push({ kind: "line", x1: 450 + s * 95, y1: 575, x2: 450 + s * 195, y2: 595, w: 4, c: PAL.brown, a: 0.55 });
  }

  // Red collar hugging the neck, with a gold heart tag.
  ops.push({ kind: "arc", cx: 450, cy: 560, r: 192, a0: Math.PI * 0.2, a1: Math.PI * 0.8, w: 22, c: PAL.red, a: 1 });
  ops.push({ kind: "disc", cx: 450, cy: 750, r: 28, c: PAL.gold, a: 1 });
  ops.push(...heartOps(450, 748, 14, PAL.red, 1));

  // A little butterfly friend by the right ear.
  ops.push({ kind: "disc", cx: 694, cy: 172, r: 15, c: PAL.pink, a: 1 });
  ops.push({ kind: "disc", cx: 730, cy: 164, r: 15, c: PAL.pinkSoft, a: 1 });
  ops.push({ kind: "disc", cx: 698, cy: 198, r: 10, c: PAL.pinkSoft, a: 1 });
  ops.push({ kind: "disc", cx: 726, cy: 192, r: 10, c: PAL.pink, a: 1 });
  ops.push({ kind: "line", x1: 712, y1: 168, x2: 712, y2: 204, w: 7, c: PAL.brown, a: 1 });
  ops.push({ kind: "line", x1: 710, y1: 170, x2: 700, y2: 156, w: 3, c: PAL.brown, a: 1 });
  ops.push({ kind: "line", x1: 714, y1: 170, x2: 724, y2: 156, w: 3, c: PAL.brown, a: 1 });

  return ops;
}

// =============================================================== main ====
const SIZE = 900;
const raster = new Raster(SIZE, SIZE, 2);
raster.fillVertical([255, 233, 210], [255, 211, 168]);

// Soft sun glow behind the cat, painted as a fading stack of big discs.
const glow: Op[] = [];
for (let i = 0; i < 24; i++) {
  const r = 430 - i * 16;
  glow.push({ kind: "disc", cx: 450, cy: 420, r, c: [255, 248, 232], a: 0.028 });
}
raster.run(glow);
raster.run(buildScene());

const png = writePng(SIZE, SIZE, raster.toRgb());
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png (${png.length} bytes, ${SIZE}x${SIZE})`);
