import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { outline } from '../tools/uses/spade.ts';

/** A spade on a canvas: `size` from its middle to its tip. */
const draw = (c: CanvasRenderingContext2D, x: number, y: number, size: number): void => {
  const all = outline(96), tall = Math.max(...all.map((p) => p[1])), low = Math.min(...all.map((p) => p[1])), k = (size * 2) / (tall - low);
  c.beginPath();
  for (const [px, py] of all) c.lineTo(x + px * k, y - (py - (tall + low) / 2) * k);
  c.fill();
  c.beginPath();
  c.moveTo(x, y + size * 0.2);
  c.quadraticCurveTo(x, y + size * 1.1, x + size * 0.42, y + size * 1.32);
  c.lineTo(x - size * 0.42, y + size * 1.32);
  c.quadraticCurveTo(x, y + size * 1.1, x, y + size * 0.2);
  c.fill();
};
const paint = (w: number, h: number, on: (c: CanvasRenderingContext2D) => void): CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  on(canvas.getContext('2d')!);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** Small, drawn on something by hand. Nobody says what for. */
export const pip = (size: number, colour: string, opacity: number): Mesh => {
  const map = paint(128, 128, (c) => { c.fillStyle = colour; draw(c, 64, 56, 44); });
  const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.renderOrder = 2;
  return m;
};
