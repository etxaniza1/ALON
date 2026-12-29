import { CanvasTexture, SRGBColorSpace } from 'three';

/** What people draw by hand: marks in chalk, and children's pictures. */
type G = CanvasRenderingContext2D;
type P = readonly [number, number];
const wobble = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 - 0.5; }; };
const sheet = (w: number, h: number): [HTMLCanvasElement, G] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const texture = (c: HTMLCanvasElement): CanvasTexture => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };

/** A line that a hand has drawn, in wax or chalk: it goes over it twice and never quite the same. */
const stroke = (g: G, pts: readonly P[], r: () => number, wide: number, colour: string, times = 2): void => {
  g.strokeStyle = colour; g.lineCap = g.lineJoin = 'round';
  for (let n = 0; n < times; n++) {
    g.lineWidth = wide * (0.75 + 0.4 * (r() + 0.5)); g.globalAlpha = 0.75;
    g.beginPath();
    pts.forEach(([x, y], i) => { const p = [x + r() * wide * 0.7, y + r() * wide * 0.7] as const; if (i) g.lineTo(...p); else g.moveTo(...p); });
    g.stroke();
  }
  g.globalAlpha = 1;
};
const round = (x: number, y: number, a: number, b = a, from = 0, to = 6.4): P[] => Array.from({ length: 25 }, (_, k) => { const t = from + ((to - from) * k) / 24; return [x + Math.cos(t) * a, y + Math.sin(t) * b] as const; });
/** The four of a pack of cards, each as one line. About a middle, so large. */
const marks: readonly ((x: number, y: number, s: number) => readonly (readonly P[])[])[] = [
  (x, y, s) => [round(x, y - 0.42 * s, 0.33 * s, 0.33 * s, 1.9, 7.6), round(x - 0.4 * s, y + 0.16 * s, 0.33 * s, 0.33 * s, 0.3, 6), round(x + 0.4 * s, y + 0.16 * s, 0.33 * s, 0.33 * s, -2.8, 2.9), [[x, y], [x - 0.04 * s, y + 0.5 * s], [x - 0.24 * s, y + 0.86 * s], [x + 0.24 * s, y + 0.86 * s], [x + 0.04 * s, y + 0.5 * s]]],
  (x, y, s) => [[[x, y - 0.86 * s], [x + 0.3 * s, y - 0.45 * s], [x + 0.66 * s, y - 0.06 * s], [x + 0.68 * s, y + 0.3 * s], [x + 0.36 * s, y + 0.46 * s], [x + 0.03 * s, y + 0.2 * s], [x - 0.36 * s, y + 0.46 * s], [x - 0.68 * s, y + 0.3 * s], [x - 0.66 * s, y - 0.06 * s], [x - 0.3 * s, y - 0.45 * s], [x, y - 0.86 * s]], [[x, y + 0.3 * s], [x - 0.24 * s, y + 0.86 * s], [x + 0.24 * s, y + 0.86 * s], [x, y + 0.3 * s]]],
  (x, y, s) => [[[x, y - 0.88 * s], [x + 0.58 * s, y], [x, y + 0.88 * s], [x - 0.58 * s, y], [x, y - 0.88 * s]]],
  (x, y, s) => [[[x, y + 0.84 * s], [x - 0.62 * s, y + 0.1 * s], [x - 0.76 * s, y - 0.32 * s], [x - 0.48 * s, y - 0.66 * s], [x - 0.12 * s, y - 0.54 * s], [x, y - 0.22 * s], [x + 0.12 * s, y - 0.54 * s], [x + 0.48 * s, y - 0.66 * s], [x + 0.76 * s, y - 0.32 * s], [x + 0.62 * s, y + 0.1 * s], [x, y + 0.84 * s]]],
];
/** All four in chalk, two and two: clubs, spades, then diamonds and hearts under them. */
export const chalked = (): CanvasTexture => {
  const [c, g] = sheet(512, 512), r = wobble(41);
  marks.forEach((m, k) => { for (const l of m(128 + 256 * (k % 2), 128 + 256 * Math.floor(k / 2), 104)) stroke(g, l, r, 17, '#f1efe6', 3); });
  // Bark takes it badly.
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 2600; k++) { g.globalAlpha = 0.5; g.beginPath(); g.arc((r() + 0.5) * 512, (r() + 0.5) * 512, 0.6 + 2.2 * (r() + 0.5) ** 3, 0, 7); g.fill(); }
  return texture(c);
};

const INK = '#2c2a33', RED = '#a83a2c', BLUE = '#3f5d8c', GREEN = '#55703a', YELLOW = '#c99a22', BROWN = '#6b4a2e';
/** Each breaks off somewhere. The last is of those who left them here. */
const pictures: readonly ((g: G, r: () => number) => void)[] = [
  // A house without a way in.
  (g, r) => {
    stroke(g, [[150, 400], [150, 210], [390, 210], [390, 400], [150, 400]], r, 7, RED); stroke(g, [[130, 212], [270, 110], [410, 212]], r, 7, BROWN);
    for (const x of [195, 305]) { stroke(g, [[x, 250], [x + 45, 250], [x + 45, 300], [x, 300], [x, 250]], r, 5, BLUE); }
    for (let k = 0; k < 30; k++) stroke(g, [[40 + k * 15, 420], [43 + k * 15 + r() * 8, 400 + r() * 10]], r, 5, GREEN, 1);
  },
  // Somebody without a face, and one hand.
  (g, r) => {
    stroke(g, round(256, 130, 58), r, 7, INK); stroke(g, [[256, 190], [256, 320]], r, 7, BLUE); stroke(g, [[256, 320], [205, 430]], r, 7, BLUE); stroke(g, [[256, 320], [300, 430]], r, 7, BLUE);
    stroke(g, [[256, 225], [165, 280]], r, 7, BLUE); for (let k = 0; k < 5; k++) stroke(g, [[165, 280], [136 + k * 4, 262 + k * 13]], r, 4, INK); stroke(g, [[256, 225], [310, 252]], r, 7, BLUE);
  },
  // A bird with a wing.
  (g, r) => {
    stroke(g, round(250, 270, 110, 58), r, 7, BROWN); stroke(g, round(380, 215, 38), r, 7, BROWN); stroke(g, [[415, 210], [455, 222], [414, 230]], r, 5, YELLOW); stroke(g, round(388, 208, 4), r, 6, INK);
    stroke(g, [[240, 235], [170, 90], [215, 120], [235, 95], [262, 130], [292, 112], [285, 232]], r, 6, BLUE); stroke(g, [[235, 328], [228, 385]], r, 5, YELLOW); stroke(g, [[142, 262], [70, 240], [84, 275], [66, 300], [144, 285]], r, 6, BROWN);
  },
  // A sun, before anybody gave it anything to look with.
  (g, r) => {
    stroke(g, round(256, 240, 96), r, 8, YELLOW, 3); for (let k = 0; k < 11; k++) { const a = k * 0.571 + 0.2; stroke(g, [[256 + Math.cos(a) * 118, 240 + Math.sin(a) * 118], [256 + Math.cos(a) * 178, 240 + Math.sin(a) * 178]], r, 8, YELLOW); }
    stroke(g, round(256, 252, 48, 36, 0.35, 2.8), r, 7, INK);
  },
  // Stairs that go nowhere, and a door up there by itself.
  (g, r) => {
    const l: P[] = [[60, 430]]; for (let k = 0; k < 6; k++) { l.push([60 + k * 42, 395 - k * 35], [102 + k * 42, 395 - k * 35]); } stroke(g, l, r, 7, INK);
    stroke(g, [[400, 160], [400, 60], [450, 60], [450, 160], [400, 160]], r, 6, BLUE); stroke(g, round(440, 112, 3), r, 6, INK);
  },
  // A dog. It has not got as far as its hind legs.
  (g, r) => {
    stroke(g, round(330, 200, 52, 44), r, 7, BROWN); stroke(g, [[300, 165], [290, 215], [312, 220]], r, 7, INK); stroke(g, round(345, 190, 4), r, 6, INK); stroke(g, round(380, 210, 6), r, 7, INK);
    stroke(g, [[300, 235], [190, 240], [120, 246]], r, 7, BROWN); stroke(g, [[330, 245], [328, 300]], r, 7, BROWN); stroke(g, [[300, 300], [292, 390]], r, 7, BROWN); stroke(g, [[328, 300], [330, 392]], r, 7, BROWN); stroke(g, [[300, 300], [235, 306]], r, 7, BROWN);
  },
  // Four, hand in hand, and one more.
  (g, r) => {
    [BLUE, INK, RED, GREEN].forEach((colour, k) => {
      const x = 74 + k * 88, y = 170 + (k % 2) * 14;
      for (const l of marks[k]!(x, y, 34)) stroke(g, l, r, 5, INK);
      stroke(g, [[x, y + 40], [x, y + 128]], r, 6, colour); stroke(g, [[x - 22, y + 196], [x, y + 128], [x + 22, y + 196]], r, 6, colour); stroke(g, [[x - 42, y + 92], [x, y + 62], [x + 42, y + 92]], r, 6, colour);
    });
    const x = 432, y = 178, dots = (pts: readonly P[]): void => { g.fillStyle = INK; g.globalAlpha = 0.6; for (let i = 1; i < pts.length; i++) for (let u = 0; u < 1; u += 0.34) { g.beginPath(); g.arc(pts[i - 1]![0] + (pts[i]![0] - pts[i - 1]![0]) * u + r() * 3, pts[i - 1]![1] + (pts[i]![1] - pts[i - 1]![1]) * u + r() * 3, 2.4, 0, 7); g.fill(); } g.globalAlpha = 1; };
    dots(round(x, y, 34).filter((_, k) => k % 2 === 0)); for (const l of [[[x, y + 40], [x, y + 84], [x, y + 128]], [[x - 22, y + 196], [x, y + 128], [x + 22, y + 196]], [[x - 40, y + 92], [x, y + 62], [x + 40, y + 92]]] as const) dots(l);
  },
];
export const DRAWN = pictures.length;
/** One of them, on a sheet that has been in the ground. */
export const childs = (k: number): { canvas: HTMLCanvasElement; map: CanvasTexture } => {
  const [c, g] = sheet(512, 512), r = wobble(977 + k * 31);
  g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, 512, 512);
  for (let n = 0; n < 60; n++) { const x = (r() + 0.5) * 512, y = (r() + 0.5) * 512, R = 20 + 90 * (r() + 0.5), s = g.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, 'rgba(96,72,40,0.13)'); s.addColorStop(1, 'rgba(96,72,40,0)'); g.fillStyle = s; g.fillRect(0, 0, 512, 512); }
  pictures[k]!(g, r);
  // Where it was folded, and earth on it.
  g.globalAlpha = 0.16; g.strokeStyle = '#3a2c18'; g.lineWidth = 2; g.beginPath(); g.moveTo(256 + r() * 8, 0); g.lineTo(256 + r() * 8, 512); g.moveTo(0, 256 + r() * 8); g.lineTo(512, 256 + r() * 8); g.stroke();
  g.fillStyle = '#3a2a18';
  for (let n = 0; n < 420; n++) { g.globalAlpha = 0.15 + 0.4 * (r() + 0.5); g.beginPath(); g.arc((r() + 0.5) * 512, (r() + 0.5) * 512, 0.5 + 2.4 * (r() + 0.5) ** 4, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  return { canvas: c, map: texture(c) };
};
