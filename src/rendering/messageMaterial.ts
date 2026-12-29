import { CanvasTexture, Color, ShaderMaterial, SRGBColorSpace } from 'three';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

const W = 1024, H = 256;

/** Always the same wobble for the same writing. */
const wobble = (seed: number) => (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };

/** Gone over twice, and not quite closed. */
const heart = (g: CanvasRenderingContext2D, x: number, y: number, size: number, r: () => number): void => {
  g.lineWidth = Math.max(3, size * 0.075);
  for (let i = 0; i < 2; i++) {
    const a = size / 2, o = (): number => r() * size * 0.07;
    g.beginPath();
    g.moveTo(x + o(), y - a * 0.45 + o());
    g.bezierCurveTo(x - a * 0.5 + o(), y - a * 1.15 + o(), x - a * 1.35 + o(), y - a * 0.3 + o(), x + o(), y + a * 0.95 + o());
    g.bezierCurveTo(x + a * 1.35 + o(), y - a * 0.35 + o(), x + a * 0.55 + o(), y - a * 1.1 + o(), x + o(), y - a * 0.42 + o());
    g.stroke();
  }
};
/** Written by hand: every letter a little off. A number is that many strokes, every fifth across the four before. */
export const createWriting = (what: string | number, seed: number, mirrored = false): CanvasTexture => {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = wobble(seed * 7919 + 13);
  c.width = W; c.height = H;
  if (mirrored) { g.translate(W, 0); g.scale(-1, 1); }
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = 'round';
  if (typeof what === 'number') {
    const n = Math.min(what, 40), groups = Math.ceil(n / 5), step = Math.min(30, 860 / (groups * 5 + groups));
    let x = 60;
    g.lineWidth = 8;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      if (i % 5 === 4) { g.moveTo(x - step * 4.6, 168 + r() * 16); g.lineTo(x + step * 0.1, 84 + r() * 16); x += step; } else { g.moveTo(x + r() * 6, 66 + r() * 14); g.lineTo(x + r() * 8, 186 + r() * 14); x += step; }
      g.stroke();
    }
  } else if (what === '♥') heart(g, W / 2, H / 2, 150, r);
  else {
    const lines = what.split('\n'), row = (H - 10) / lines.length;
    let size = lines.length > 1 ? row * 0.92 : 104;
    g.textBaseline = 'middle';
    // No letter for that one: it is drawn.
    const each = (ch: string): number => (ch === '♥' ? size * 0.72 : g.measureText(ch).width);
    const wide = (line: string): number => { g.font = `${size}px Andika, sans-serif`; return [...line].reduce((n, ch) => n + each(ch), 0) * 1.03; };
    while (lines.some((line) => wide(line) > W - 70)) size -= 4;
    for (const [i, line] of lines.entries()) {
      let x = (W - wide(line)) / 2;
      const y = H / 2 + (i - (lines.length - 1) / 2) * row;
      for (const ch of line) {
        g.save();
        g.translate(x, y + r() * size * 0.12 + (x / W - 0.5) * -14);
        g.rotate(r() * 0.12);
        if (ch === '♥') heart(g, size * 0.36, 0, size * 0.62, r); else g.fillText(ch, 0, 0);
        g.restore();
        x += each(ch) * 1.03 + r() * 3;
      }
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** Pencil or chalk on whatever is behind it. By torchlight only, if `torch`. */
export const createMessageMaterial = (map: CanvasTexture, ink: 'chalk' | 'pencil', torch: boolean): ShaderMaterial => new ShaderMaterial({
  name: 'message', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  uniforms: { uTorch: shared.uTorch, uTorchAt: shared.uTorchAt, uTorchTo: shared.uTorchTo, uMap: { value: map }, uMuch: { value: 1 }, uInk: { value: ink === 'chalk' ? new Color(0.86, 0.84, 0.76) : new Color(0.035, 0.035, 0.045) } },
  vertexShader: 'varying vec2 vUv; varying vec3 vW, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vW, vN; uniform sampler2D uMap; uniform vec3 uInk; uniform float uMuch;
    ${GLSL_NOISE} ${GLSL_TORCH}
    void main() {
      float a = texture2D(uMap, vUv).a * (0.62 + 0.38 * smoothstep(0.25, 0.6, vnoise(vUv * vec2(420.0, 105.0))));
      vec3 held = torchLight(vW, normalize(vN));
      ${torch ? 'a *= clamp(held.g * 2.2, 0.0, 0.92); vec3 c = uInk * min(held, vec3(1.1));' : `a *= 0.8; vec3 c = uInk * ${ink === 'chalk' ? '0.8' : '1.0'} + uInk * held * 0.5;`}
      a *= uMuch;
      if (a < 0.01) discard;
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
