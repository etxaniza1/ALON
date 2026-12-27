import { BufferAttribute, Color, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { NOISE } from '../cinema/ink.ts';
import { CUT as C, POWER as P } from '../config/power.ts';
import { clamp01, lerp, smoothstep, TAU } from '../core/math.ts';
import { CARD_BACK, CARD_HALF } from '../rendering/cardBack.ts';
import { JOKER } from '../rendering/joker.ts';

const Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0);

/** The cards that come out of the finger, and stand in a wheel. */
const cardMaterial = (light: Color, glow: { value: number }): ShaderMaterial => new ShaderMaterial({
  name: 'cards', side: DoubleSide, transparent: true,
  uniforms: { uLight: { value: light }, uGlow: glow },
  vertexShader: /* glsl */ `
    attribute float heat; varying vec2 vP; varying vec3 vN, vV; varying float vHeat;
    void main() {
      vP = position.xy / ${CARD_HALF[1].toFixed(4)}; vHeat = heat;
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vV = cameraPosition - w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uLight; uniform float uGlow; varying vec2 vP; varying vec3 vN, vV; varying float vHeat;
    ${JOKER} ${NOISE} ${CARD_BACK}
    void main() {
      vec2 p = vP; float edge = cardEdge(p), w = fwidth(p.y) * 1.2, shape = 1.0 - smoothstep(-w, w * 0.3, edge);
      if (shape <= 0.0) discard;
      vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), v = normalize(vV), paper = vec3(0.86, 0.79, 0.65) * (0.9 + 0.12 * cloud(p * 3.0)), c, gold = vec3(1.0, 0.62, 0.2);
      float bright;
      if (gl_FrontFacing) {
        float d = joker(p / 0.52), rim = abs(edge + 0.12);
        c = mix(paper, vec3(0.006, 0.005, 0.009), 1.0 - smoothstep(-w * 2.0, w * 2.0, d));
        c = mix(c, vec3(0.42, 0.012, 0.022), smoothstep(0.022 + w, 0.022 - w, rim));
        bright = exp(-max(d, 0.0) * 9.0) * step(0.0, d);
      } else { c = cardBack(p, edge, paper); bright = smoothstep(0.012, 0.004, abs(edge + 0.09)); }
      float lit = 0.55 + 0.2 * n.y + 0.45 * max(0.0, dot(n, normalize(vec3(-0.35, 0.85, 0.4)))), around = smoothstep(-0.05, 0.0, edge);
      // Even in the dark they can be told: a little light of their own, along the edges.
      vec3 o = c * (max(uLight, vec3(0.16)) * lit) + gold * (0.10 * bright + 0.35 * around) * uGlow + gold * vHeat * (0.35 * bright + 0.9 * around);
      o += max(uLight, vec3(0.1)) * 0.07 * pow(max(0.0, dot(n, normalize(normalize(vec3(-0.35, 0.85, 0.4)) + v))), 40.0);
      gl_FragColor = vec4(o, shape);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** That cap once more, large, in the middle of them, for a moment. */
const stampMaterial = (at: { value: number }, strength: { value: number }): ShaderMaterial => new ShaderMaterial({
  name: 'stamp', transparent: true, depthWrite: false, depthTest: false,
  uniforms: { uAt: at, uStrength: strength },
  vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float uAt, uStrength; varying vec2 vP;
    ${JOKER} ${NOISE}
    void main() {
      vec2 p = vP * 1.45; float w = fwidth(p.y), d = joker(p) + 0.05 * (cloud(p * 6.0 + uAt) - 0.5) * uAt, out_ = smoothstep(0.35, 1.0, uAt);
      d += out_ * (0.1 + 0.5 * cloud(p * 5.0));
      float body = 1.0 - smoothstep(-w, w, d), rim = exp(-abs(d) * 22.0), ring = exp(-abs(length(p) - 0.35 - 1.05 * sqrt(uAt)) * 26.0) * (1.0 - uAt);
      float glow = (rim + ring) * (1.0 - out_) * uStrength;
      gl_FragColor = vec4(mix(vec3(0.004, 0.003, 0.006), vec3(1.0, 0.58, 0.18), clamp(glow * 1.4, 0.0, 1.0)), clamp(max(0.88 * body * (1.0 - out_), glow), 0.0, 1.0));
      #include <colorspace_fragment>
    }`,
});

/** What is left in the air for a moment where the horn has been. */
const trailMaterial = (strength: { value: number }): ShaderMaterial => new ShaderMaterial({
  name: 'trail', transparent: true, depthWrite: false, side: DoubleSide,
  uniforms: { uStrength: strength },
  vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float uStrength; varying vec2 vP;
    ${NOISE}
    void main() {
      float late = vP.x, along = vP.y, fade = pow(1.0 - late, 1.6) * smoothstep(0.0, 0.35, along), torn = smoothstep(late * 0.9, late * 0.9 + 0.25, cloud(vec2(along * 9.0, late * 2.0)) + 0.25);
      float rim = smoothstep(0.78, 0.98, along);
      vec3 c = mix(vec3(0.45, 0.03, 0.03), vec3(1.0, 0.62, 0.22), clamp(rim + pow(1.0 - late, 3.0) * 0.7, 0.0, 1.0));
      gl_FragColor = vec4(c, clamp(fade * torn * (0.75 + 0.25 * rim), 0.0, 1.0) * uStrength);
      #include <colorspace_fragment>
    }`,
});
const STEPS = 20;

/** How the horn is held: where the finger ends, how the hand is turned, and how much of it is a horn yet. `was` says where it stood a while before. */
export interface Horn { k: number; tip: Vector3; turn: Quaternion; trail: number; /** Which way it goes: 1 to the left. It curves that way. */ side: number; was(ago: number, tip: Vector3, turn: Quaternion): void }

/** Thirteen cards out of the tip of a finger. They stand in a wheel in front of the player, and what is thrown at it goes back. */
export class Wheel {
  readonly group = new Group();
  private readonly cards: InstancedMesh;
  private readonly stamp: Mesh;
  private readonly trail: Mesh;
  private readonly left = { value: 0 };
  private readonly glow = { value: 1 };
  private readonly stampAt = { value: 1 };
  private readonly strength = { value: 1 };
  private readonly heat: InstancedBufferAttribute;
  /** How far round it has gone, and how fast it goes. */
  private angle = 0;
  private speed = 0;
  /** Seconds since something met it, and how many times they have been turned over by then. */
  private since = 1e3;
  private overs = 0;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly own = new Quaternion();
  private readonly p = new Vector3();
  private readonly hub = new Vector3();
  private readonly set = new Vector3();
  private readonly lay = new Quaternion();
  private readonly size = new Vector3();

  constructor(light: Color) {
    const plane = new PlaneGeometry(CARD_HALF[0] * 2, CARD_HALF[1] * 2);
    this.heat = new InstancedBufferAttribute(new Float32Array(P.cards), 1).setUsage(DynamicDrawUsage);
    plane.setAttribute('heat', this.heat);
    this.cards = new InstancedMesh(plane, cardMaterial(light, this.glow), P.cards);
    this.cards.instanceMatrix.setUsage(DynamicDrawUsage);
    this.stamp = new Mesh(new PlaneGeometry(1, 1), stampMaterial(this.stampAt, this.strength));
    this.stamp.renderOrder = 2;
    this.cards.frustumCulled = this.stamp.frustumCulled = false;
    const ribbon = new PlaneGeometry(1, 1, STEPS, 6);
    (ribbon.attributes.position as BufferAttribute).setUsage(DynamicDrawUsage);
    this.trail = new Mesh(ribbon, trailMaterial(this.left));
    this.trail.renderOrder = 1;
    this.trail.frustumCulled = false;
    this.group.add(this.cards, this.stamp, this.trail);
    this.group.visible = false;
  }

  /** Something has met it. */
  strike(strength: number): void {
    this.since = 0;
    this.overs++;
    this.speed += P.struck.faster;
    this.strength.value = strength;
  }

  /** They all burn along their edges, without turning over: it has cut. */
  flare(strength: number): void { this.flared = strength; }
  private flared = 0;

  /** A place along the horn, `u` from the finger to the point, and which way it runs there. */
  private along(u: number, side: number, tip: Vector3, turn: Quaternion, out: Vector3): number {
    const bend = (Math.PI / 2) * u;
    out.set(-side * C.curve * (1 - Math.cos(bend)), C.long * Math.sin(bend) * 0.8 + C.long * 0.2 * u, 0).applyQuaternion(turn).add(tip);
    return side * Math.atan2(C.curve * Math.sin(bend), C.long * (0.8 * Math.cos(bend) + 0.2));
  }

  private sweep(horn: Horn): void {
    const { trail, p, q } = this, at = trail.geometry.attributes.position as BufferAttribute;
    trail.visible = (this.left.value = horn.trail) > 0.01;
    if (!trail.visible) return;
    for (let i = 0; i <= STEPS; i++) {
      horn.was((i / STEPS) * C.trail, this.hub, q);
      // As the plane is made: from left to right, and from the top down.
      for (let j = 0; j <= 6; j++) { this.along(1 - (j / 6) * 0.85, horn.side, this.hub, q, p); at.setXYZ(j * (STEPS + 1) + i, p.x, p.y, p.z); }
    }
    at.needsUpdate = true;
  }

  clear(): void { this.group.visible = false; this.since = 1e3; this.overs = 0; this.speed = P.turns; }

  /** `t` seconds since they began to come, `gone` 0 .. 1 while they go back, `tip` the end of the finger, `wide` the shape of the screen. */
  update(dt: number, t: number, gone: number, tip: Vector3, wide: number, horn: Horn): void {
    const { cards, stamp, m, q, own, p, hub, size } = this, S = P.struck, s = (this.since += dt);
    this.group.visible = t > P.first && gone < 1;
    if (!this.group.visible) return;
    this.flared *= Math.exp(-6 * dt);
    this.speed += (P.turns - this.speed) * (1 - Math.exp(-3.2 * dt));
    this.angle += this.speed * dt;
    // On an upright phone, further away, so that all of it is there.
    const far = 1 / Math.min(1, Math.max(0.42, wide * 0.98)), hit = Math.exp(-s * 7) * Math.min(1, s / 0.03), after = Math.sin(Math.PI * clamp01((s - 0.07) / 0.4));
    hub.set(P.at[0] * far, P.at[1] + Math.sin(t * 1.7) * 0.002, P.at[2] * far - S.ahead * hit);
    for (let i = 0; i < P.cards; i++) {
      const out = smoothstep(0, 1, clamp01((t - P.first - i * P.every) / P.opens)) * (1 - smoothstep(0, 1, clamp01(gone * 1.5 - (i / P.cards) * 0.5)));
      const way = (i / P.cards) * TAU + this.angle - (1 - out) * 3.6, reach = P.round * (1 - 0.2 * hit + 0.13 * after);
      // Turned over in a wave that goes round, from the top to both sides.
      const later = (Math.abs(Math.sin(way / 2 - Math.PI / 4)) * S.wave), over = this.overs - 1 + smoothstep(0, 1, clamp01((s - later) / S.over));
      const turned = this.overs === 0 ? 1 : over + 1;
      p.set(Math.cos(way) * reach, Math.sin(way) * reach, 0.012 * Math.sin(way * 2 + t * 2)).add(hub);
      p.lerpVectors(tip, p, out);
      p.z += 0.05 * Math.sin(Math.PI * out);
      own.setFromAxisAngle(Z, way - Math.PI / 2);
      own.multiply(q.setFromAxisAngle(Y, turned * Math.PI + P.blade + (1 - out) * 5));
      let large = P.size * lerp(0.12, 1, Math.min(1, out * 1.6)) * (out > 0.001 ? 1 : 0);
      // One behind another along the finger, each a little smaller than the last.
      const u = i / (P.cards - 1), k = smoothstep(0, 1, clamp01(horn.k * 1.35 - u * 0.35));
      if (k > 0) {
        const lies = this.along(u, horn.side, horn.tip, horn.turn, this.set);
        p.lerp(this.set, k);
        this.lay.copy(horn.turn).multiply(q.setFromAxisAngle(Z, lies + horn.side * C.lean * (1 - 0.35 * u))).multiply(q.setFromAxisAngle(Y, 0.24));
        own.slerp(this.lay, k);
        p.addScaledVector(Z, 0.0016 * i * k);
        large = lerp(large, lerp(C.size[0], C.size[1], u), k);
      }
      cards.setMatrixAt(i, m.compose(p, own, size.setScalar(large)));
      this.heat.setX(i, Math.exp(-Math.max(0, s - later) * 5) * (s < 3 ? 1 : 0) * this.strength.value + 0.3 * k + this.flared * k);
    }
    this.sweep(horn);
    cards.instanceMatrix.needsUpdate = this.heat.needsUpdate = true;
    this.glow.value = 0.75 + 0.25 * Math.sin(t * 3.1);
    const at = (this.stampAt.value = clamp01(s / S.stamp));
    stamp.visible = at < 1;
    hub.set(P.at[0] * far, P.at[1], P.at[2] * far);
    stamp.position.copy(hub).setZ(hub.z + 0.02);
    stamp.scale.setScalar(lerp(0.13, 0.25, 1 - (1 - at) ** 3));
  }
}
