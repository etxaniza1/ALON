import { CanvasTexture, SRGBColorSpace } from 'three';

/** Always the same hand. */
const hand = (seed: number) => (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const texture = (c: HTMLCanvasElement): CanvasTexture => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.lineCap = g.lineJoin = 'round'; return [c, g]; };
type Line = (t: number) => readonly [x: number, y: number];
const TAU = Math.PI * 2;

/** What one of them has not got: an eye, an ear or a mouth, in red thread on linen, in the hoop it was sewn in. */
export const sewn = (which: number): { canvas: HTMLCanvasElement; map: CanvasTexture } => {
  const [canvas, g] = sheet(640, 640), r = hand(97 + which * 31), C = 320;
  g.save();
  g.beginPath(); g.arc(C, C, 282, 0, TAU); g.clip();
  g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, 640, 640);
  for (let i = 0; i < 640; i += 4) { g.fillStyle = `rgba(90,74,48,${(0.07 + 0.09 * (r() + 0.5)).toFixed(3)})`; g.fillRect(i, 0, 1.6, 640); g.fillStyle = `rgba(255,250,235,${(0.08 + 0.12 * (r() + 0.5)).toFixed(3)})`; g.fillRect(0, i, 640, 1.6); }
  // It has been lying there for a long time.
  for (const [x, y, s, k] of [[180, 470, 190, 0.2], [470, 200, 150, 0.14], [360, 390, 260, 0.1]] as const) { const q = g.createRadialGradient(x, y, 4, x, y, s); q.addColorStop(0, `rgba(96,66,30,${k})`); q.addColorStop(1, 'rgba(96,66,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 640, 640); }
  const stitch = (x0: number, y0: number, x1: number, y1: number, wide: number, dark = false): void => {
    g.lineWidth = wide + 2.5; g.strokeStyle = 'rgba(40,8,8,0.5)'; g.beginPath(); g.moveTo(x0 + 1.5, y0 + 2.5); g.lineTo(x1 + 1.5, y1 + 2.5); g.stroke();
    const k = r();
    g.lineWidth = wide; g.strokeStyle = dark ? `rgb(${40 + k * 16},${14 + k * 6},${16 + k * 6})` : `rgb(${168 + k * 44},${22 + k * 14},${26 + k * 14})`; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.lineWidth = wide * 0.28; g.strokeStyle = dark ? 'rgba(160,120,120,0.25)' : 'rgba(255,170,150,0.4)'; g.beginPath(); g.moveTo(x0 - 0.8, y0 - 0.8); g.lineTo(x1 - 0.8, y1 - 0.8); g.stroke();
  };
  /** One stitch after another along it. */
  const run = (f: Line, n: number, wide = 7): void => { for (let i = 0; i < n; i++) { const a = f(i / n), b = f((i + 0.82) / n); stitch(a[0] + r() * 4, a[1] + r() * 4, b[0] + r() * 4, b[1] + r() * 4, wide); } };
  /** And side by side, from one to the other. */
  const fill = (f: Line, h: Line, n: number, wide = 6, dark = false): void => { for (let i = 0; i <= n; i++) { const a = f(i / n), b = h(i / n); stitch(a[0] + r() * 5, a[1] + r() * 5, b[0] + r() * 5, b[1] + r() * 5, wide, dark); } };
  const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): Line => (t) => { const a = from + (to - from) * t; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; };
  if (which === 0) {
    const lid = (up: number): Line => (t) => [120 + 400 * t, C - up * 118 * Math.sin(Math.PI * t) ** 0.8];
    run(lid(1), 21, 9); run(lid(-0.86), 20, 8); run((t) => [128 + 384 * t, C - 40 - 122 * Math.sin(Math.PI * t) ** 0.8], 17, 5);
    fill(arc(C, C, 84, 84, 0, TAU), arc(C, C, 42, 42, 0, TAU), 58, 6);
    fill(arc(C, C, 38, 38, 0, TAU), arc(C, C, 4, 4, 0, TAU), 30, 7, true);
    for (let i = 0; i < 9; i++) { const t = 0.1 + i * 0.1, [x, y] = lid(1)(t), k = (t - 0.5) * 60; stitch(x, y - 8, x + k, y - 50 + Math.abs(k) * 0.5, 5); }
  } else if (which === 1) {
    const outer: Line = (t) => { const a = -2.75 + t * 4.7; return [C + 10 + Math.cos(a) * 128 * (1 - 0.35 * t), C - 40 + Math.sin(a) * 168 * (a > 0 ? 1.12 : 1)]; };
    run(outer, 34, 9);
    run((t) => { const p = outer(0.08 + t * 0.74); return [C + 8 + (p[0] - C - 8) * 0.72, C - 34 + (p[1] - C + 34) * 0.74]; }, 24, 6);
    run((t) => [C - 88 + 62 * Math.sin(t * 3), C - 92 + 260 * t], 12, 7);
    fill(arc(C - 14, C + 10, 40, 54, 0.6, 5.4), arc(C - 10, C + 10, 10, 18, 0.6, 5.4), 26, 7, true);
  } else {
    const top = (k: number): Line => (t) => [112 + 416 * t, C - 8 - k * (72 * Math.sin(Math.PI * t) ** 0.75 - 26 * Math.exp(-(((t - 0.5) / 0.09) ** 2)))], low = (k: number): Line => (t) => [112 + 416 * t, C - 8 + k * 104 * Math.sin(Math.PI * t) ** 0.8];
    fill(top(1), top(0.32), 46, 7); fill(low(1), low(0.42), 46, 7);
    fill(top(0.24), low(0.34), 40, 8, true);
    // Sewn shut, too.
    for (let i = 0; i < 6; i++) { const x = 190 + i * 52; stitch(x, C - 44, x + 14, C + 52, 6); }
  }
  // Where it goes on.
  run((t) => [C + 40 * Math.sin(t * 5), 470 + 150 * t], 8, 5);
  g.restore();
  const wood = g.createLinearGradient(60, 40, 560, 600);
  wood.addColorStop(0, '#b98a55'); wood.addColorStop(0.5, '#8a5f36'); wood.addColorStop(1, '#5b3b20');
  g.strokeStyle = 'rgba(30,18,8,0.45)'; g.lineWidth = 34; g.beginPath(); g.arc(C + 1, C + 3, 284, 0, TAU); g.stroke();
  g.strokeStyle = wood; g.lineWidth = 28; g.beginPath(); g.arc(C, C, 284, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(40,24,10,0.55)'; g.lineWidth = 2.5; g.beginPath(); g.arc(C, C, 284, 0, TAU); g.stroke();
  g.fillStyle = '#8d8468'; g.fillRect(C - 17, 14, 34, 20); g.fillStyle = '#c9bf9d'; g.fillRect(C - 4, 5, 8, 38);
  return { canvas, map: texture(canvas) };
};

/** Four drawings in a row, in chalk, by somebody in a hurry: what each of them has not got, who sits down, what comes, and what one does. */
export const told = (): CanvasTexture => {
  const [canvas, g] = sheet(2048, 512), r = hand(4021);
  g.strokeStyle = g.fillStyle = '#fff';
  /** Gone over twice, never quite in the same place. */
  const line = (points: readonly (readonly [number, number])[], wide = 6): void => { g.lineWidth = wide * 1.4; for (let k = 0; k < 2; k++) { g.beginPath(); points.forEach(([x, y], i) => { const u = x + r() * 5, v = y + r() * 5; if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.stroke(); } };
  const round = (x: number, y: number, rx: number, ry = rx, from = 0, to = TAU, wide = 6): void => line(Array.from({ length: 19 }, (_, i) => { const a = from + ((to - from) * i) / 18; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const; }), wide);
  const eye = (x: number, y: number, s: number): void => { round(x, y, s, s * 0.55); g.beginPath(); g.arc(x, y, s * 0.3, 0, TAU); g.fill(); };
  const ear = (x: number, y: number, s: number): void => { round(x, y, s * 0.6, s, -2.4, 1.9); round(x - s * 0.05, y, s * 0.28, s * 0.5, -2, 1.6, 4); };
  const mouth = (x: number, y: number, s: number): void => { round(x, y, s, s * 0.5); line([[x - s, y], [x - s * 0.4, y + 3], [x + s * 0.4, y - 3], [x + s, y]], 4); for (const d of [-0.5, 0, 0.5]) line([[x + d * s, y - s * 0.4], [x + d * s, y + s * 0.4]], 3); };
  const arrowless = (x: number): void => { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + i * 17, 262 + r() * 6, 4, 0, TAU); g.fill(); } };
  /** Long, thin, and with nothing where the rest of the face would be. */
  const long = (x: number, y: number, tall: number, face: (x: number, y: number, s: number) => void): void => { round(x, y, 31, 37); face(x, y, 19); line([[x, y + 38], [x + 3, y + tall * 0.6]]); line([[x, y + 60], [x - 34, y + tall * 0.42], [x - 27, y + tall * 0.68]]); line([[x, y + 60], [x + 36, y + tall * 0.44], [x + 30, y + tall * 0.7]]); line([[x + 3, y + tall * 0.6], [x - 16, y + tall]]); line([[x + 3, y + tall * 0.6], [x + 20, y + tall]]); };
  const chair = (x: number, y: number, s: number, turn = 0): void => { g.save(); g.translate(x, y); g.rotate(turn); line([[-0.4 * s, -s], [-0.4 * s, 0.8 * s]]); line([[-0.4 * s, 0], [0.45 * s, 0], [0.45 * s, 0.8 * s]]); line([[-0.4 * s, -s], [-0.36 * s, -0.55 * s]], 4); g.restore(); };
  long(90, 128, 300, eye); long(236, 96, 330, ear); long(382, 134, 290, mouth);
  arrowless(478);
  // Whoever sits where the light is.
  line([[700, 34], [560, 430]], 4); line([[748, 34], [900, 430]], 4); round(724, 32, 30, 13); chair(728, 330, 74);
  round(716, 214, 25); line([[716, 240], [714, 326], [764, 328], [766, 396]]); line([[716, 262], [752, 306]]); round(727, 430, 178, 22, 0, TAU, 4);
  arrowless(950);
  // They are one, and it has hold of a chair.
  for (const [x, y, f] of [[1096, 138, eye], [1172, 84, ear], [1252, 146, mouth]] as const) { round(x, y, 30, 36); f(x, y, 18); line([[x, y + 37], [1174, 238]]); }
  line([[1174, 238], [1178, 350]], 11); line([[1178, 350], [1140, 456]], 8); line([[1178, 350], [1220, 456]], 8); line([[1174, 246], [1110, 300], [1070, 262]], 7); line([[1174, 246], [1262, 276], [1318, 208]], 7); chair(1338, 176, 38, 0.5);
  arrowless(1410);
  // One finger, and it goes back.
  line([[1560, 470], [1556, 392], [1526, 344], [1540, 322], [1572, 346], [1574, 176], [1588, 160], [1602, 176], [1606, 318], [1634, 312], [1654, 326], [1660, 390], [1644, 470]], 7); line([[1610, 320], [1612, 356]], 4); line([[1636, 318], [1636, 354]], 4);
  for (const [x, y, a] of [[1640, 142, 0.3], [1560, 116, -0.35], [1604, 84, 0]] as const) { g.save(); g.translate(x, y); g.rotate(a); line([[-13, -19], [13, -19], [13, 19], [-13, 19], [-13, -19]], 4); g.restore(); }
  line(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return [1690 + 160 * t, 150 - 74 * Math.sin(Math.PI * t * 0.9)] as const; }).filter((_, i) => i % 3 !== 2), 4);
  chair(1884, 172, 34, -0.7); for (const [x, y, s] of [[1912, 268, 20], [1952, 240, 20], [1992, 272, 20]] as const) { round(x, y, s, s * 1.15); line([[x - 8, y - 6], [x, y + 3]], 3); line([[x, y - 6], [x - 8, y + 3]], 3); line([[x, y + 23], [1954, 322]], 4); }
  line([[1954, 322], [1950, 400]], 8); line([[1950, 400], [1924, 462]]); line([[1950, 400], [1984, 460]]);
  return texture(canvas);
};
