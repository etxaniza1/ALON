import { CanvasTexture, type Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { outline } from '../tools/uses/spade.ts';

/** A spade, or the same thing upside down without its foot, on a canvas: `size` from its middle to its tip. */
const draw = (c: CanvasRenderingContext2D, x: number, y: number, size: number, heart: boolean): void => {
  const all = outline(96), tall = Math.max(...all.map((p) => p[1])), low = Math.min(...all.map((p) => p[1])), k = (size * 2) / (tall - low), s = heart ? 1 : -1;
  c.beginPath();
  for (const [px, py] of all) c.lineTo(x + px * k, y + s * (py - (tall + low) / 2) * k);
  c.fill();
  if (heart) return;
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
  const map = paint(128, 128, (c) => { c.fillStyle = colour; draw(c, 64, 56, 44, false); });
  const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.renderOrder = 2;
  return m;
};

/** One card: a heart on one side, and on the other what a heart is upside down. */
export const card = (): { group: Group; tint(light: Color): void; fade(v: number): void } => {
  const face = (heart: boolean): CanvasTexture => paint(252, 352, (c) => {
    c.fillStyle = '#f4eedf';
    c.beginPath(); c.roundRect(1, 1, 250, 350, 20); c.fill();
    c.strokeStyle = '#00000022'; c.lineWidth = 2; c.stroke();
    c.fillStyle = heart ? '#b3202a' : '#0c0a10';
    draw(c, 126, heart ? 176 : 164, 62, heart);
    for (const turn of [0, Math.PI]) { c.save(); c.translate(126, 176); c.rotate(turn); draw(c, -96, heart ? -138 : -142, 15, heart); c.restore(); }
  });
  const group = new Group(), shape = new PlaneGeometry(0.063, 0.088);
  const sides = [true, false].map((heart) => {
    const m = new Mesh(shape, new MeshBasicMaterial({ map: face(heart), transparent: true }));
    if (!heart) m.rotation.y = Math.PI;
    group.add(m);
    return m;
  });
  return {
    group,
    tint: (light) => { for (const m of sides) m.material.color.copy(light); },
    fade: (v) => { for (const m of sides) m.material.opacity = v; },
  };
};
