import { CanvasTexture, SRGBColorSpace } from 'three';

/** A warm smear of light, the same from everywhere. */
export const smear = (): CanvasTexture => {
  const c = document.createElement('canvas'), n = (c.width = c.height = 128), g = c.getContext('2d')!, r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, how] of [[0, 'rgba(255,214,120,0.95)'], [0.09, 'rgba(255,184,74,0.7)'], [0.28, 'rgba(255,150,40,0.24)'], [0.6, 'rgba(255,130,30,0.06)'], [1, 'rgba(255,120,20,0)']] as const) r.addColorStop(at, how);
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
};
