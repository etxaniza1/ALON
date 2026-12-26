import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { clamp01 } from '../core/math.ts';
import { joker } from './joker.ts';

/** That cap, on a canvas: `size` from its middle to its top. A dot at a time, with soft edges. */
const draw = (c: CanvasRenderingContext2D, x: number, y: number, size: number): void => {
  const reach = Math.ceil(size * 1.1);
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
    c.globalAlpha = clamp01(0.5 - joker(i / size, -j / size) * size);
    if (c.globalAlpha > 0) c.fillRect(x + i, y + j, 1, 1);
  }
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
  const map = paint(128, 128, (c) => { c.fillStyle = colour; draw(c, 64, 64, 56); });
  const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.renderOrder = 2;
  return m;
};
