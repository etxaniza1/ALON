import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { createRng } from '../core/rng.ts';
import type { Suit } from '../world/lab/layout.ts';

/** Words and signs painted on things out of doors, with nothing behind them, and as worn as those are. */
const painted = (w: number, h: number, width: number, height: number, wear: number, paint: (c: CanvasRenderingContext2D) => void): Mesh<PlaneGeometry, MeshLambertMaterial> => {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, rng = createRng(w * 7 + h);
  canvas.width = w;
  canvas.height = h;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  paint(c);
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < wear; i++) { c.globalAlpha = 0.25 + 0.6 * rng(); c.fillRect(rng() * w, rng() * h, 2 + rng() * rng() * 46, 1 + rng() * 2.4); }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const m = new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true;
  m.renderOrder = 1;
  return m;
};
const INK = '#2b3036';

/** What is on the boards. Where the numbers hang there was one painted, and somebody has scratched it out. */
export const boards = (lines: readonly [string, string], width: number, height: number): Mesh => painted(1024, Math.round((1024 * height) / width), width, height, 900, (c) => {
  const h = c.canvas.height;
  c.fillStyle = INK;
  c.font = '150px Andika, sans-serif';
  c.fillText(lines[0], 512, h * 0.2);
  c.font = '84px Andika, sans-serif';
  c.fillText(lines[1], 512, h * 0.46);
  c.strokeStyle = 'rgba(70,62,50,0.85)';
  const rng = createRng(8);
  for (let i = 0; i < 46; i++) { const x = 400 + rng() * 170, y = h * (0.62 + rng() * 0.24); c.lineWidth = 2 + rng() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30 + rng() * 90, y - 40 + rng() * 80); c.stroke(); }
});

export const numeral = (words: string, width: number, height: number, plate: string | null = null): Mesh<PlaneGeometry, MeshLambertMaterial> => painted(384, Math.round((384 * height) / width), width, height, 60, (c) => {
  if (plate) { c.fillStyle = plate; c.fillRect(0, 0, 384, c.canvas.height); }
  c.fillStyle = INK;
  c.font = `${words.length > 3 ? 128 : 190}px Andika, sans-serif`;
  c.fillText(words, 192, c.canvas.height * 0.54);
});

/** One of the four suits, on a small plate of its own. */
export const suitPlate = (suit: Suit, size: number): Mesh => painted(128, 128, size, size, 40, (c) => {
  c.fillStyle = '#e4e0d2';
  c.fillRect(4, 4, 120, 120);
  c.fillStyle = suit === 'hearts' || suit === 'diamonds' ? '#9b2f27' : INK;
  const disc = (x: number, y: number, r: number): void => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const shape = (...p: number[]): void => { c.beginPath(); c.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.fill(); };
  const stem = (): void => shape(64, 62, 78, 104, 50, 104);
  if (suit === 'diamonds') shape(64, 20, 94, 64, 64, 108, 34, 64);
  if (suit === 'clubs') { disc(64, 42, 18); disc(44, 70, 18); disc(84, 70, 18); disc(64, 62, 10); stem(); }
  if (suit === 'hearts') { disc(47, 48, 20); disc(81, 48, 20); shape(29.5, 58, 98.5, 58, 64, 104); shape(47, 48, 81, 48, 64, 70); }
  if (suit === 'spades') { disc(47, 70, 19); disc(81, 70, 19); shape(30.5, 61, 97.5, 61, 64, 20); shape(47, 70, 81, 70, 64, 52); stem(); }
});
