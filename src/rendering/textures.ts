import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { createRng, range } from '../core/rng.ts';

const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas is not available');
  return [c, g];
};

/** A tiling field of brush-stroke blades, used as a brightness map for the lawn. */
export const createGrassTexture = (anisotropy: number): CanvasTexture => {
  const S = 512;
  const [c, g] = canvas(S, S);
  const rng = createRng(77);
  g.fillStyle = 'rgb(96,96,96)';
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const depth = i / 9000;
    const x = rng() * S, y = rng() * S, len = range(rng, 9, 26), lean = range(rng, -8, 8);
    const v = Math.round(range(rng, 55, 130) + depth * 85);
    g.strokeStyle = `rgba(${v},${v},${v},0.8)`;
    g.lineWidth = range(rng, 1, 2.4);
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        if (x + ox < -30 || x + ox > S + 30 || y + oy < -30 || y + oy > S + 30) continue;
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + lean * 0.3, y + oy - len * 0.6, x + ox + lean, y + oy - len);
        g.stroke();
      }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.colorSpace = NoColorSpace;
  t.anisotropy = anisotropy;
  return t;
};

/** The sheet lying in the grass. */
export const createLetterTexture = (lines: readonly string[]): CanvasTexture => {
  const [c, g] = canvas(512, 720);
  g.fillStyle = '#fbfaf5';
  g.fillRect(0, 0, 512, 720);
  const fold = g.createLinearGradient(0, 340, 0, 380);
  fold.addColorStop(0, 'rgba(0,0,0,0)');
  fold.addColorStop(0.5, 'rgba(60,60,80,0.10)');
  fold.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fold;
  g.fillRect(0, 340, 512, 40);
  g.fillStyle = '#26262c';
  g.font = '44px Andika, sans-serif';
  g.textAlign = 'center';
  lines.forEach((line, i) => g.fillText(line, 256, 300 + i * 64));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
