import { CanvasTexture, SRGBColorSpace } from 'three';
import { createRng, range } from '../../core/rng.ts';

const W = 300, H = 384;
const PAPERS = ['#c9a27c', '#8fb0ac', '#c4918e', '#a9a0c0', '#b9b183'], CLOTHES = ['#8d3f35', '#3f6277', '#a8812f', '#4f6e4a', '#6a5688', '#d8cdb6'], HAIR = ['#3a2a20', '#7a5230', '#b08a4e', '#20202a', '#8c8880'];

/** A photograph of somebody. Everything about them has been kept except the face. */
export class Portrait {
  readonly canvas = document.createElement('canvas');
  readonly texture: CanvasTexture;
  /** 0 nobody behind them; then nearer each time. */
  visitor = 0;
  private readonly seed: number;

  constructor(seed: number) {
    this.seed = seed;
    this.canvas.width = W;
    this.canvas.height = H;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.paint();
  }

  setVisitor(step: number): void {
    if (step === this.visitor) return;
    this.visitor = step;
    this.paint();
  }

  private paint(): void {
    const g = this.canvas.getContext('2d')!, rng = createRng(this.seed * 977 + 5), pick = (a: readonly string[]): string => a[Math.floor(rng() * a.length)]!;
    const paper = pick(PAPERS), back = g.createLinearGradient(0, 0, 0, H);
    back.addColorStop(0, paper);
    back.addColorStop(1, '#6b5a48');
    g.globalAlpha = 1;
    g.fillStyle = back;
    g.fillRect(0, 0, W, H);
    const soft = (x: number, y: number, rx: number, ry: number, colour: string, a = 1): void => { g.globalAlpha = a; g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
    const person = (x: number, base: number, k: number, child: boolean): void => {
      const cloth = pick(CLOTHES), hair = pick(HAIR), skin = pick(['#e3bd9b', '#c99873', '#9a6c4d', '#efcfb2']), head = 40 * k, neck = base - (child ? 96 : 128) * k;
      g.globalAlpha = 1;
      g.fillStyle = cloth;
      g.beginPath();
      g.moveTo(x - 74 * k, base + 8);
      g.bezierCurveTo(x - 80 * k, neck + 42 * k, x - 48 * k, neck + 18 * k, x, neck + 14 * k);
      g.bezierCurveTo(x + 48 * k, neck + 18 * k, x + 80 * k, neck + 42 * k, x + 74 * k, base + 8);
      g.fill();
      g.fillStyle = skin;
      g.fillRect(x - 13 * k, neck - 14 * k, 26 * k, 34 * k);
      soft(x, neck - 46 * k, head + 9 * k, head + 15 * k, hair);
      soft(x, neck - 38 * k, head - 3 * k, head + 8 * k, skin);
      soft(x, neck - 66 * k, head + 1 * k, 21 * k, hair);
      // Smooth, and a little lighter where the rubbing was.
      soft(x, neck - 34 * k, head * 0.62, head * 0.78, '#f2e2cf', 0.28);
      soft(x + 3 * k, neck - 32 * k, head * 0.4, head * 0.52, '#f7ecdf', 0.3);
      if (rng() < 0.5) { g.globalAlpha = 1; g.fillStyle = '#efe6d4'; g.beginPath(); g.moveTo(x - 20 * k, neck + 16 * k); g.lineTo(x, neck + 42 * k); g.lineTo(x + 20 * k, neck + 16 * k); g.fill(); }
    };
    const kind = Math.floor(rng() * 4);
    if (this.visitor > 0) {
      // Not part of the family.
      const k = [0, 0.42, 0.72, 1.15][Math.min(3, this.visitor)]!, x = W * (kind % 2 ? 0.2 : 0.8), top = H * 0.62 - 190 * k;
      soft(x, top + 34 * k, 21 * k, 27 * k, '#100f14', 0.94);
      g.fillStyle = '#100f14';
      g.globalAlpha = 0.94;
      g.fillRect(x - 5 * k, top + 50 * k, 10 * k, 60 * k);
      soft(x, top + 210 * k, 36 * k, 140 * k, '#100f14', 0.94);
    }
    if (kind === 0) person(W / 2, H, 1.35, false);
    else if (kind === 1) { person(W * 0.36, H - 20, 0.95, false); person(W * 0.68, H, 0.86, true); }
    else if (kind === 2) { person(W * 0.3, H - 34, 0.86, false); person(W * 0.72, H - 34, 0.86, false); person(W * 0.5, H + 6, 0.74, true); }
    else person(W / 2, H, 1.15, true);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(196,150,84,0.2)';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,240,214,${range(rng, 0.03, 0.12)})`; g.fillRect(rng() * W, rng() * H, range(rng, 1, 3), range(rng, 1, 14)); }
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72);
    v.addColorStop(0, 'rgba(50,30,14,0)');
    v.addColorStop(1, 'rgba(50,30,14,0.5)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    this.texture.needsUpdate = true;
  }
}
