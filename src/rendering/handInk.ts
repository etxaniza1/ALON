import type { SkinnedMesh } from 'three';
import { BufferAttribute, Matrix4, Vector3 } from 'three';
import { HAND } from '../config/body.ts';
import { JOKER } from './joker.ts';

/** What there is on the back of the player's right hand, 0 .. 1 each: a mark over the first knuckle, what is drawn in the middle, and what runs up that finger now and then. */
export interface HandInk { mark: { value: number }; tattoo: { value: number }; /** How far up the first finger it has run. */ power: { value: number } }

const at = ([x, y]: readonly [number, number]): string => `vec2(${x}, ${y})`;

/**
 * `inkOn(p)`: how black that point is. `p` is in metres on the back of the hand as it was modelled: to
 * its outer side, towards the fingers, and out of it. Where there is no hand, `p.z` is 0.
 */
export const HAND_INK = /* glsl */ `
  uniform float uMark, uTattoo, uPower;
  ${JOKER}
  float stroke(float d, float wide, float w) { return 1.0 - smoothstep(wide - w, wide + w, abs(d)); }
  float between(vec2 p, vec2 a, vec2 b, out float k) { vec2 q = p - a, d = b - a; k = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return length(q - d * k); }
  float inkOn(vec3 at) {
    if (uMark <= 0.0) return 0.0;
    float finger = 0.0;
    if (uPower > 0.0) {
      // Two threads wind up the first finger, over and under one another, and its end goes black.
      vec2 u = at.xy - ${at(HAND.finger.from)}; float up = u.y / ${HAND.finger.long}, px_ = max(length(fwidth(at.xy)) * 0.7, 0.00012), swing = 0.0052 * (1.0 - 0.35 * up), wave = up * 13.0;
      u.x += 0.0018 * up;
      float on = step(0.0, up) * step(up, uPower * 1.1) * step(abs(u.x), 0.013);
      float threads = max(stroke(u.x - swing * sin(wave), 0.0009, px_), stroke(u.x + swing * sin(wave), 0.0006, px_));
      threads = max(threads, 1.0 - smoothstep(0.0011 - px_, 0.0011 + px_, abs(u.x) + abs(fract(wave / 3.1416) - 0.5) * 0.004));
      float dipped = smoothstep(0.0, 0.05, up - (1.02 - 0.3 * uPower) - 0.03 * sin(u.x * 900.0)) * step(0.4, uPower);
      finger = on * max(threads, dipped);
    }
    // That finger hangs a little below the back of the hand, and nothing else is drawn there.
    if (at.z <= 0.0) return finger;
    vec2 v = (at.xy - ${at(HAND.knuckles[0])}) / ${HAND.mark};
    float w = clamp(fwidth(v.y) * 1.2, 0.02, 0.4), d = joker(v);
    // While it comes: a drop, threads that run out of it under the skin, and all of it drawn back into the shape.
    float far = length(v), turn = atan(v.y, v.x), rest = 1.0 - uMark, reach = 4.6 * sin(3.1416 * sqrt(uMark));
    float bend = turn * 2.5 + 0.7 * sin(far * 2.1 + turn * 2.0) + 0.3 * sin(far * 5.3 - turn);
    float thread = abs(sin(bend)) * far - 0.075 * clamp(1.0 - far / max(reach, 0.01), 0.0, 1.0);
    thread = max(thread, far - reach) + step(1.0, uMark);
    float drop = far - 1.25 * smoothstep(0.0, 0.3, uMark) - 0.14 * sin(turn * 3.0 + uMark * 5.0) - 0.1 * sin(turn * 5.0 - uMark * 4.0) * sin(turn * 2.0 + 1.0);
    d = mix(min(drop, d + rest * 2.0), d, smoothstep(0.45, 0.95, uMark));
    float ink = max(1.0 - smoothstep(-w, w, d), 0.85 * (1.0 - smoothstep(-w * 0.6, w * 1.4, thread)) * smoothstep(0.0, 0.08, rest)) * smoothstep(0.0, 0.04, uMark);
    ink = max(ink, finger);
    if (uTattoo <= 0.0) return ink;
    // From the mark a line runs down to the middle of the hand; there it goes round, and puts out points like those of a collar.
    vec2 c = at.xy - ${at(HAND.middle)}; float px = max(length(fwidth(at.xy)) * 0.7, 0.00012), k, r = ${HAND.ring};
    float line = smoothstep(0.0, 0.25, uTattoo), round_ = smoothstep(0.2, 0.62, uTattoo), out_ = smoothstep(0.55, 1.0, uTattoo);
    vec2 to = ${at(HAND.knuckles[0])} - ${at(HAND.middle)}, side = normalize(vec2(-to.y, to.x));
    vec2 a = to - normalize(to) * ${HAND.mark} * 1.02, b = normalize(to) * r;
    float l = between(c + side * 0.0007 * sin(dot(c, normalize(to)) * 420.0), a, b, k), drawn = stroke(l, 0.00055 * (1.25 - 0.5 * k), px) * step(k, line + 0.001) * step(0.001, line);
    float turned = mod(atan(c.y, c.x) - atan(to.y, to.x) + 6.2832, 6.2832) / 6.2832, shown = step(min(turned, 1.0 - turned) * 2.0, round_);
    float ring = max(stroke(length(c) - r, 0.00045, px), stroke(length(c) - r * 0.86, 0.0002, px)) * shown;
    // A lozenge in it, cut in four, like the one he wears.
    float loz = abs(c.x) * 1.35 + abs(c.y), inner = max(stroke(loz - r * 0.66, 0.0004, px), (1.0 - smoothstep(r * 0.36 - px, r * 0.36 + px, loz)) * step(0.00035, min(abs(c.x), abs(c.y)))) * smoothstep(0.5, 0.8, uTattoo);
    drawn = max(drawn, max(ring, inner));
    // Twelve of them, one after another, and a dot at the end of each.
    float part = atan(c.y, c.x) - atan(to.y, to.x), sector = 6.2832 / 12.0, k12 = floor(part / sector) + 0.5, own = (part - k12 * sector) / sector * 2.0;
    float edge = r * (1.14 + 0.2 * (1.0 - abs(own))), come = smoothstep(0.0, 1.0, out_ * 1.6 - 0.6 * abs(mod(k12 * sector + 3.1416, 6.2832) - 3.1416) / 3.1416);
    drawn = max(drawn, stroke((length(c) - edge) * 0.8, 0.0003, px) * come);
    float mid = (k12 * sector) + atan(to.y, to.x);
    drawn = max(drawn, (1.0 - smoothstep(0.00055 - px, 0.00055 + px, length(c - r * 1.47 * vec2(cos(mid), sin(mid))))) * come);
    return max(ink, 0.9 * drawn);
  }`;

/** Where each point of a mesh is on the back of the right hand. */
export const measureHand = (m: SkinnedMesh): void => {
  const { position, skinIndex, skinWeight } = m.geometry.attributes, n = position!.count, out = new Float32Array(n * 3), { bones, boneInverses } = m.skeleton;
  const wrist = bones.findIndex((b) => b.name === 'Mano_R'), of = bones.map((b) => /^(Mano|Indice1|Corazon1|Anular1|Menique1|Pulgar1|Indice2|Corazon2|Anular2|Menique2|Indice3)_R$/.test(b.name));
  if (wrist >= 0) {
    const to = new Matrix4().multiplyMatrices(boneInverses[wrist]!, m.bindMatrix), p = new Vector3(), told = bones[wrist]!.userData as Record<'fingers' | 'palm', number[]>, along = new Vector3().fromArray(told.fingers), palm = new Vector3().fromArray(told.palm), across = new Vector3().crossVectors(palm, along);
    for (let i = 0; i < n; i++) {
      let share = 0;
      for (let k = 0; k < 4; k++) if (of[skinIndex!.getComponent(i, k)]) share += skinWeight!.getComponent(i, k);
      if (share < 0.5) continue;
      p.fromBufferAttribute(position as BufferAttribute, i).applyMatrix4(to);
      out.set([p.dot(across), p.dot(along), -p.dot(palm)], i * 3);
    }
  }
  m.geometry.setAttribute('hand', new BufferAttribute(out, 3));
};
