import { BufferAttribute, BufferGeometry, CanvasTexture, SRGBColorSpace } from 'three';

/** Where a foot has been put down, which way it was going, and which of the two. */
export interface Print { x: number; z: number; y: number; yaw: number; left: boolean }

export const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
/** The sole of a left foot, toes up. */
export const foot = (): CanvasTexture => canvas(128, 256, (g) => {
  g.filter = 'blur(2px)';
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath(); g.moveTo(62, 244); g.bezierCurveTo(30, 244, 30, 196, 42, 160); g.bezierCurveTo(50, 132, 22, 104, 30, 78); g.bezierCurveTo(40, 54, 92, 50, 100, 82); g.bezierCurveTo(106, 112, 84, 130, 86, 162); g.bezierCurveTo(92, 206, 92, 244, 62, 244); g.fill();
  for (const [x, y, r] of [[92, 38, 13], [70, 30, 9], [52, 34, 8], [37, 43, 7], [25, 56, 6]] as const) { g.beginPath(); g.ellipse(x, y, r * 0.86, r * 1.1, 0, 0, 7); g.fill(); }
});
/** All of them in one, each flat on what is under it. */
export const prints = (all: readonly Print[]): BufferGeometry => {
  const g = new BufferGeometry(), p: number[] = [], n: number[] = [], uv: number[] = [], index: number[] = [];
  for (const [i, { x, z, y, yaw, left }] of all.entries()) {
    const a = yaw + (left ? 0.1 : -0.1), s = Math.sin(a), c = Math.cos(a);
    // Seen from above, left is on the left of the way one goes.
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const dx = -u * 0.068, dz = v * 0.136; p.push(x + dx * c + dz * s, y + 0.006, z - dx * s + dz * c); n.push(0, 1, 0); uv.push(((left ? u : -u) + 1) / 2, (v + 1) / 2); }
    const k = i * 4; index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index);
  g.computeBoundingSphere();
  return g;
};
