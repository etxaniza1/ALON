import { CanvasTexture, SRGBColorSpace } from 'three';
import { pick, type Rng } from '../../../core/rng.ts';

const W = 512, H = 384;

/** A photograph on a wall: a canvas, so that what hangs there can change. */
export class Picture {
  readonly canvas = document.createElement('canvas');
  readonly texture: CanvasTexture;
  private readonly g: CanvasRenderingContext2D;

  constructor(seed: number) {
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = this.canvas.getContext('2d')!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.paint(seed);
  }

  /** What hangs there before anyone has been anywhere: hills, by someone in a hurry. */
  paint(seed: number): void {
    const { g } = this, sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#5a94c9');
    sky.addColorStop(1, '#cfe0e2');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    ['#86a964', '#6d9450', '#557d3f'].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, 210 + i * 52 + Math.sin(x * 0.011 + seed * 2.1 + i * 1.9) * 34 + Math.sin(x * 0.027 + seed + i) * 9);
      g.lineTo(W, H);
      g.fill();
    });
    this.age();
  }

  async show(image: Blob): Promise<void> {
    const b = await createImageBitmap(image), k = Math.max(W / b.width, H / b.height);
    this.g.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k);
    b.close();
    this.age();
  }

  /** Years of sun through the same window. */
  private age(): void {
    const { g } = this;
    g.fillStyle = 'rgba(214,176,112,0.2)';
    g.fillRect(0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
    v.addColorStop(0, 'rgba(60,36,14,0)');
    v.addColorStop(1, 'rgba(60,36,14,0.42)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    this.texture.needsUpdate = true;
  }
}

/** Up to `n` different ones, in no order. */
export const choose = <T>(rng: Rng, items: readonly T[], n: number): T[] => {
  const left = [...items], out: T[] = [];
  while (left.length && out.length < n) {
    const one = pick(rng, left);
    out.push(one);
    left.splice(left.indexOf(one), 1);
  }
  return out;
};
