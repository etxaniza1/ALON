import { CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { clamp01, smoothstep, TAU } from '../core/math.ts';
import { createRng, range } from '../core/rng.ts';
import { SPADE } from '../rendering/bodyMaterial.ts';

/** Half of a card's width and height, in metres. He has large hands. */
const HALF = [0.052, 0.074] as const;
/** The figure in the middle: from its middle to its tip, in halves of the height. */
const FIGURE = 0.46;
const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
  float cloud(vec2 p) { return grain(p) * 0.55 + grain(p * 2.3 + 7.0) * 0.3 + grain(p * 5.1 + 3.0) * 0.15; }`;

/** What is printed whatever way up it is: the letter in two corners and the lines round the edge. */
const print = (): CanvasTexture => {
  const w = 512, h = Math.round((w * HALF[1]) / HALF[0]), canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = c.fillStyle = '#fff';
  for (const turn of [0, Math.PI]) {
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(turn);
    c.font = '700 74px Georgia, "Times New Roman", serif';
    c.textAlign = 'center';
    c.fillText('A', -w / 2 + 58, -h / 2 + 88);
    // A frame of two lines, open where the corners are, that curls in on itself.
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(-w / 2 + 112, -h / 2 + 32); c.lineTo(w / 2 - 32, -h / 2 + 32); c.lineTo(w / 2 - 32, h / 2 - 190); c.stroke();
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-w / 2 + 122, -h / 2 + 42); c.lineTo(w / 2 - 42, -h / 2 + 42); c.lineTo(w / 2 - 42, h / 2 - 200); c.stroke();
    c.lineWidth = 2.5;
    for (const [x, y, s] of [[w / 2 - 78, -h / 2 + 78, 1], [w / 2 - 60, h / 2 - 214, 0.6]] as const) {
      c.beginPath();
      for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 1.6, r = 27 * s * (1 - i / 75); c.lineTo(x + Math.cos(a) * r, y - Math.sin(a) * r); }
      c.stroke();
    }
    c.restore();
  }
  const t = new CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
};

/**
 * A card of his. On it is a heart, and a heart the other way up is a spade that wants only its foot.
 * The red goes black, the foot runs down, and then the ink leaves the paper.
 */
export class Card {
  readonly group = new Group();
  readonly light = { value: new Color(1, 1, 1) };
  /** 0 .. 1 each: red to black, the ink off the paper, the paper to ash, and how much it is bent. */
  readonly ink = { value: 0 };
  readonly blank = { value: 0 };
  readonly ash = { value: 0 };
  readonly bend = { value: 0 };

  constructor() {
    const m = new ShaderMaterial({
      name: 'card', transparent: true, side: DoubleSide,
      uniforms: { uLight: this.light, uInk: this.ink, uBlank: this.blank, uAsh: this.ash, uBend: this.bend, uPrint: { value: print() } },
      vertexShader: /* glsl */ `
        uniform float uBend; varying vec2 vP; varying vec3 vN, vV;
        void main() {
          vP = position.xy / ${HALF[1].toFixed(4)};
          vec3 p = position; float x = position.x / ${HALF[0].toFixed(4)};
          p.z -= uBend * 0.02 * x * x;
          vN = normalize(mat3(modelMatrix) * normalize(vec3(uBend * 0.04 * x / ${HALF[0].toFixed(4)}, 0.0, 1.0)));
          vec4 w = modelMatrix * vec4(p, 1.0); vV = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLight; uniform float uInk, uBlank, uAsh; uniform sampler2D uPrint; varying vec2 vP; varying vec3 vN, vV;
        ${SPADE} ${NOISE}
        const vec2 HALF_ = vec2(${(HALF[0] / HALF[1]).toFixed(4)}, 1.0);
        float heart(vec2 p) { p = -p; p.x = abs(p.x); float a = clamp((p.y + 0.02) / 1.02, 0.0, 1.0); return min(min(length(p - vec2(0.36, -0.2)) - 0.38, length(p - vec2(0.0, 0.0)) - 0.12), max(p.y < -0.02 ? 1.0 : p.x - 0.7 * pow(1.0 - a, 1.25), p.y - 1.0)); }
        void main() {
          vec2 p = vP, q = abs(p) - HALF_ + 0.09;
          float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.09, w = fwidth(p.y) * 1.2, shape = 1.0 - smoothstep(-w, w * 0.3, edge);
          float n = cloud(p * 5.0 + 2.0);
          float burnt = uAsh * 1.35 - 0.15 - (n * 0.75 + 0.25 * (p.y * 0.5 + 0.5));
          if (shape <= 0.0 || burnt > 0.0) discard;
          vec3 normal = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), view = normalize(vV), colour;
          float fibre = grain(p * vec2(60.0, 240.0)) * 0.5 + grain(p * 190.0) * 0.5, gloss = 0.05;
          vec3 paper = vec3(0.86, 0.79, 0.65) * (0.93 + 0.08 * fibre) * (0.86 + 0.2 * cloud(p * 2.2)) * (1.0 - 0.35 * smoothstep(-0.12, 0.0, edge) * (0.5 + n));
          if (gl_FrontFacing) {
            // The black comes up from the point of the heart, like ink into paper.
            float rise = smoothstep(-0.12, 0.05, uInk * 2.6 - 1.05 - (p.y * 1.0 + 0.3 * (cloud(p * 7.0) - 0.5)) - 0.25);
            vec2 at = p / ${FIGURE.toFixed(3)};
            float d = heart(at), foot = smoothstep(0.55, 1.0, uInk);
            float stem = max(spade(-at), at.y - (0.18 + 0.8 * foot));
            d = foot > 0.0 ? min(d, stem) : d;
            // A drop at the end of what is running.
            if (foot > 0.0 && foot < 1.0) d = min(d, length(at - vec2(0.0, 0.16 + 0.78 * foot)) - 0.09);
            d += (cloud(at * 9.0) - 0.5) * 0.035 * smoothstep(0.0, 0.3, uInk) * (1.0 - 0.6 * foot);
            // It leaves from the edges inwards, and in holes.
            d += uBlank * (1.5 + 0.9 * cloud(at * 3.0)) * step(0.001, uBlank);
            float body = 1.0 - smoothstep(-w * 2.0, w * 2.0, d);
            // Two small ones, in the corners.
            vec2 c = p * (p.y > 0.0 ? 1.0 : -1.0) - vec2(-HALF_.x + 0.158, HALF_.y - 0.345);
            float small = mix(heart(c / 0.085), spade(c / 0.085), step(0.5, rise)), corner = 1.0 - smoothstep(-w * 9.0, w * 9.0, small);
            float printed = max(texture2D(uPrint, p / HALF_ * 0.5 + 0.5).r, corner) * (1.0 - smoothstep(0.1, 0.9, uBlank * 1.6 - n * 0.6));
            vec3 red = vec3(0.42, 0.012, 0.022) * (0.85 + 0.3 * cloud(p * 11.0)), black = vec3(0.006, 0.005, 0.009);
            vec3 dye = mix(red, black, rise);
            // Wet where it has just come.
            float front = rise * (1.0 - rise) * 4.0;
            colour = mix(paper, paper * vec3(0.55, 0.42, 0.45), front * 0.35 * smoothstep(0.25, 0.0, d));
            colour = mix(colour, dye, max(printed * 0.93, body));
            // What the ink leaves behind is hardly a stain.
            colour *= 1.0 - 0.1 * uBlank * (1.0 - smoothstep(0.0, 0.06, heart(at)));
            gloss = mix(0.05, 0.5, body * rise * smoothstep(0.0, 0.2, uInk));
          } else {
            // Its back: his own lozenges.
            vec2 z = p * vec2(5.2, 3.0); vec2 cell = vec2(z.x + z.y, z.x - z.y);
            float dark = mod(floor(cell.x) + floor(cell.y), 2.0); vec2 f = abs(fract(cell) - 0.5);
            float line = smoothstep(0.44, 0.47, max(f.x, f.y)), dot_ = 1.0 - smoothstep(0.05, 0.08, length(fract(cell) - 0.5));
            colour = mix(vec3(0.02, 0.016, 0.026), vec3(0.3, 0.012, 0.02), dark);
            colour = mix(colour, vec3(0.55, 0.36, 0.1), max(line, dot_));
            colour = mix(colour, paper, smoothstep(-0.075, -0.068, edge));
            colour = mix(colour, vec3(0.55, 0.36, 0.1), smoothstep(0.008, 0.004, abs(edge + 0.09)));
          }
          vec3 lamp = normalize(vec3(-0.35, 0.85, 0.4));
          float lit = 0.62 + 0.22 * normal.y + 0.5 * max(0.0, dot(normal, lamp)) + 0.18 * max(0.0, dot(normal, view));
          vec3 out_ = colour * uLight * lit + uLight * gloss * pow(max(0.0, dot(normal, normalize(lamp + view))), 40.0);
          out_ = mix(out_, vec3(1.0, 0.28, 0.05) * 0.9, smoothstep(-0.05, 0.0, burnt) * step(0.001, uAsh));
          out_ *= mix(1.0, 0.15, smoothstep(-0.16, -0.05, burnt) * (1.0 - smoothstep(-0.05, -0.02, burnt)) * step(0.001, uAsh));
          gl_FragColor = vec4(out_, shape);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new Mesh(new PlaneGeometry(HALF[0] * 2, HALF[1] * 2, 24, 1), m);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.reset();
  }

  reset(): void {
    this.group.visible = false;
    this.ink.value = this.blank.value = this.ash.value = this.bend.value = 0;
  }
}

const DROPS = 130;

/** The ink itself, once it is off the paper: it hangs there in the shape it had, and goes where it is wanted. */
export class Ink {
  readonly mesh: InstancedMesh;
  private readonly drops: { at: Vector3; wait: number; size: number; turn: number; wide: number }[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly next = new Vector3();
  private readonly way = new Vector3();
  private readonly size = new Vector3();
  private readonly side = new Vector3();
  private readonly over = new Vector3();
  private readonly from = new Vector3();

  constructor(light: { value: Color }) {
    this.mesh = new InstancedMesh(new SphereGeometry(1, 14, 10), new ShaderMaterial({
      name: 'ink', uniforms: { uLight: light },
      vertexShader: /* glsl */ `
        varying vec3 vN, vV;
        void main() { mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); mat3 r = mat3(m); vN = r * (normal / vec3(dot(r[0], r[0]), dot(r[1], r[1]), dot(r[2], r[2]))); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLight; varying vec3 vN, vV;
        void main() {
          vec3 n = normalize(vN), v = normalize(vV), h = normalize(normalize(vec3(-0.35, 0.85, 0.4)) + v);
          float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
          gl_FragColor = vec4(vec3(0.004, 0.003, 0.006) + uLight * (0.75 * pow(max(0.0, dot(n, h)), 60.0) + 0.09 * rim * (0.5 + 0.5 * n.y)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }), DROPS);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    const rng = createRng(52), scale = FIGURE * HALF[1], inside = (x: number, y: number): boolean => {
      const ax = Math.abs(x), leaf = y < -0.02 ? 1 : Math.max(ax - 0.7 * (1 - Math.min(1, (y + 0.02) / 1.02)) ** 1.25, y - 1);
      return Math.min(Math.hypot(ax - 0.36, y + 0.2) - 0.36, leaf, Math.max(ax - 0.07 - 0.3 * clamp01((-0.45 - y) / 0.45) ** 2, y + 0.1, -0.9 - y)) < 0;
    };
    while (this.drops.length < DROPS) {
      const x = range(rng, -0.8, 0.8), y = range(rng, -0.95, 1);
      if (!inside(x, y)) continue;
      // The tip goes first and the foot last.
      this.drops.push({ at: new Vector3(x * scale, y * scale, 0), wait: 0.62 * (0.5 - y * 0.5) + 0.38 * rng(), size: range(rng, 0.0022, 0.0046), turn: rng() * TAU, wide: range(rng, 0.25, 1) });
    }
  }

  /** `k` from 0, on the paper, to 1, all of it there. `card` as it stands. */
  update(k: number, card: Group, to: Vector3): void {
    const { mesh, m, q, p, next, way, size } = this;
    mesh.visible = k > 0 && k < 1;
    if (!mesh.visible) return;
    this.over.copy(to).sub(card.position);
    this.side.set(-this.over.z, 0, this.over.x).normalize();
    this.drops.forEach((d, i) => {
      const own = clamp01((k - d.wait * 0.45) / 0.55);
      this.place(d, own, card, to, p);
      this.place(d, Math.min(1, own + 0.02), card, to, next);
      way.copy(next).sub(p);
      const fast = Math.min(3.2, 1 + way.length() * 45), thin = d.size * smoothstep(0, 0.1, k + 0.02) * (own >= 1 ? 0 : 1) / Math.sqrt(fast);
      if (way.lengthSq() > 1e-10) q.setFromUnitVectors(FRONT, way.normalize());
      mesh.setMatrixAt(i, m.compose(p, q, size.set(thin, thin, thin * fast)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Off the paper, round one another in a ribbon, and in. */
  private place(d: { at: Vector3; turn: number; wide: number }, k: number, card: Group, to: Vector3, out: Vector3): void {
    // His card is upside down by now, and so is what is on it.
    const { from, side } = this, go = k * k * (3 - 2 * k), lift = smoothstep(0, 0.3, k), arc = Math.sin(Math.PI * go);
    from.copy(d.at).setX(-d.at.x).setY(-d.at.y).setZ(0.004 + 0.02 * lift * d.wide).applyMatrix4(card.matrixWorld);
    out.copy(from).lerp(to, go * go * 0.4 + go * 0.6);
    const turn = d.turn + k * 9, round = arc * 0.055 * d.wide;
    out.addScaledVector(side, Math.cos(turn) * round - arc * 0.05);
    out.y += Math.sin(turn) * round + arc * 0.07;
  }
}
const FRONT = new Vector3(0, 0, 1);
