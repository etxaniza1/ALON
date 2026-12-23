// @ts-nocheck
// A bench for the hands, not part of the game. `npx vite`, open /tools/grips/ and, in the console:
//   fit('torch', 'R', ['torch'], [0.002, 0.024, -0.012])   closes the hand round it and returns the numbers for GRIPS
//   show(['torch']); takeUp('torch', lab.GRIPS.torch)      puts one in the hand; sheet([{ pose, views }]) draws it
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Body } from '../../src/player/Body.ts';
import { BURDEN, GRIPS as TOOLS, HOLDS } from '../../src/tools/catalogue.ts';
import { createToolMaterial } from '../../src/rendering/toolMaterial.ts';
const GRIPS = { ...TOOLS, chair_r: BURDEN.right, chair_l: BURDEN.left };
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), load = (u) => L.loadAsync(u);
const [zen, bag] = await Promise.all([load('/models/zen.glb'), load('/models/bag.glb')]);
zen.scene.animations = zen.animations;
const body = new Body(zen.scene);
const mat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: 2, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
const R = body.loose('R', mat), Le = body.loose('L', mat);
const W = 440, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb4c4);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(-0.45, 0.8, 0.5); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
const tool = new THREE.Group(); scene.add(tool, R.root, Le.root);
window.lab = { THREE, body, R, Le, GRIPS, HOLDS, bag, scene, tool };
/** names, views(target relative): rows of pictures */
window.sheet = (rows) => {
  const cols = Math.max(...rows.map((x) => x.views.length)); r.setSize(W * cols, W * rows.length); r.setScissorTest(true);
  rows.forEach((row, j) => { row.pose(); scene.updateMatrixWorld(true); row.views.forEach((v, i) => { const c = new THREE.PerspectiveCamera(v.fov ?? 30, 1, 0.01, 10); c.position.set(...v.from); c.up.set(...(v.up ?? [0, 1, 0])); c.lookAt(...v.to); r.setViewport(i * W, (rows.length - 1 - j) * W, W, W); r.setScissor(i * W, (rows.length - 1 - j) * W, W, W); r.render(scene, c); }); });
};
window.ready = true;

// ---------------------------------------------------------------- closing a hand round a thing

const V = THREE.Vector3;
/** Every triangle of a thing, in its own space. */
const trianglesOf = (names) => { const out = []; for (const n of names) { const m = bag.scene.getObjectByName(n), p = m.geometry.attributes.position, ix = m.geometry.index; for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map((k) => new V().fromBufferAttribute(p, ix.getX(i + k)).add(m.position)); const tri = new THREE.Triangle(...t), n_ = tri.getNormal(new V()); if (tri.getArea() > 1e-12) out.push({ tri, n: n_, c: t[0].clone().add(t[1]).add(t[2]).divideScalar(3), r: 0 }); } } for (const o of out) o.r = Math.max(o.c.distanceTo(o.tri.a), o.c.distanceTo(o.tri.b), o.c.distanceTo(o.tri.c)); return out; };
const near = new V();
/** How far outside a thing a point is, below 0 when it is inside. */
const distance = (T, p) => { let best = 1e9, s = 1; for (const t of T) { const d0 = p.distanceTo(t.c) - t.r; if (d0 > best) continue; t.tri.closestPointToPoint(p, near); const d = near.distanceTo(p); if (d < best - 1e-7) { best = d; s = near.sub(p).dot(t.n) > 0 ? -1 : 1; } } return best > 0.02 ? best : best * s; };

/** The skin that moves with each bone of a hand, in the space of that bone. */
const skinOf = (loose) => { const out = {}, m = loose.skin.reduce((a, b) => (a.geometry.index.count, /./.test(a.name), b.skeleton && b.geometry === b.geometry ? a : a)); for (const s of loose.skin) { const g = s.geometry, seen = new Set(g.index.array), P = g.attributes.position, I = g.attributes.skinIndex, Wt = g.attributes.skinWeight, v = new V(); for (const i of seen) { let b = 0; for (let k = 1; k < 4; k++) if (Wt.getComponent(i, k) > Wt.getComponent(i, b)) b = k; const at = I.getComponent(i, b), name = s.skeleton.bones[at].name; if (!/^(Mano|Indice|Corazon|Anular|Menique|Pulgar)/.test(name)) continue; v.fromBufferAttribute(P, i).applyMatrix4(s.bindMatrix).applyMatrix4(s.skeleton.boneInverses[at]); (out[name] ??= []).push(v.clone()); } } for (const k in out) { const a = out[k], step = Math.max(1, Math.floor(a.length / 45)); out[k] = a.filter((_, i) => i % step === 0); } return out; };

/** The same, looked up on a lattice that fills in as it is asked. */
const lattice = (T, h = 0.002) => { const got = new Map(), c = new V(), at = (i, j, k) => { const key = (i + 512) * 1048576 + (j + 512) * 1024 + k + 512; let d = got.get(key); if (d === undefined) got.set(key, d = distance(T, c.set(i * h, j * h, k * h))); return d; };
  return (p) => { const x = p.x / h, y = p.y / h, z = p.z / h, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k; let d = 0; for (let a = 0; a < 8; a++) { const A = a & 1, B = (a >> 1) & 1, C = a >> 2; d += at(i + A, j + B, k + C) * (A ? u : 1 - u) * (B ? v : 1 - v) * (C ? w : 1 - w); } return d; }; };

/**
 * Closes a hand the way one closes: the end joint goes with the middle one, neighbouring fingers go
 * together, the thumb comes round from its root to face them. What is looked for is flesh that touches.
 *   thumb: where its tip goes. o.along: how far to try sliding along the fingers. o.most: how far a knuckle and a middle joint may bend.
 */
window.fit = (id, side, names, thumbAt, o = {}) => {
  const loose = side === 'R' ? R : Le, { arm, root } = loose, far = lattice(trianglesOf(names)), skin = skinOf(loose), g = { ...GRIPS[id], ...o.from, at: [...(o.from?.at ?? GRIPS[id].at)], bends: [0, 1, 2, 3].map(() => [0, 0, 0]), thumb: [0, 0, 0, 0] };
  const S = side === 'R' ? 1 : -1, F = ['Indice', 'Corazon', 'Anular', 'Menique'], bone = (n) => root.getObjectByName(`${n}_${side}`), hand = bone('Mano');
  const place = () => { arm.hold(g, new V(), new THREE.Quaternion(), new V(...(o.shoulder ?? [S * 0.12, -0.2, 0.36])), new V(...(o.elbow ?? [S * 0.5, -1, 0]))); root.children[0].position.copy(arm.origin); root.updateMatrixWorld(true); };
  /** Only the fingers: the hand stays where it is. */
  const bend = () => { arm.fingers(g); hand.updateMatrixWorld(true); };
  const q = new V(), depth = (n) => { const w = bone(n).matrixWorld; let d = 1e9; for (const v of skin[`${n}_${side}`] ?? []) d = Math.min(d, far(q.copy(v).applyMatrix4(w))); return d; };
  const into = (d, give) => Math.max(0, -d - give), away = (d) => Math.min(0.025, Math.max(0, d));
  const n = new V(...g.palm).normalize(), along = new V(...g.fingers); along.addScaledVector(n, -along.dot(n)).normalize();
  const first = new V(...g.at), put = (shift, k) => { const p = first.clone().addScaledVector(along, shift).addScaledVector(n, k); g.at = [p.x, p.y, p.z]; };
  const [most, middle] = o.most ?? [1.45, 1.75], least = o.least ?? -0.12;
  const close = (shift) => {
    g.bends = F.map(() => [0, 0.05, 0.03]); g.thumb = [0, 0, 0, 0];
    let k = -0.04; if (o.slide === false) k = 0; else for (;; k += 0.0015) { put(shift, k); place(); if (k > 0.045 || depth('Mano') < (o.press ?? -0.0015) || F.some((f) => depth(`${f}1`) < -0.0025)) break; }
    put(shift, k); place();
    let total = 0, last = null;
    F.forEach((f, i) => {
      let best = 1e9, take = null; const row = arm;
      const at = (a, b) => { const e = b * 0.62; g.bends[i] = [a, b, e]; bend(); const d = [1, 2, 3].map((j) => depth(f + j));
        const cost = away(d[2]) * 1.2 + away(d[1]) * 0.7 + away(d[0]) * 0.35 + into(d[0], 0.003) * 9 + into(d[1], 0.0015) * 14 + into(d[2], 0.0012) * 14
          + 0.0035 * Math.abs(a - (0.15 + 0.62 * b)) + (last ? 0.007 * (Math.abs(a - last[0]) + 0.7 * Math.abs(b - last[1])) : 0);
        if (cost < best) { best = cost; take = [a, b, e]; } };
      for (let a = least; a <= most; a += 0.13) for (let b = 0.08; b <= middle; b += 0.15) at(a, b);
      for (const s of [0.06, 0.025]) { const [a, b] = take; for (const x of [-s, 0, s]) for (const y of [-s, 0, s]) at(Math.max(least, a + x), Math.max(0.05, b + y)); }
      g.bends[i] = take; last = take; total += best; void row;
    });
    bend(); return total + away(depth('Mano')) * 1.5;
  };
  let cheapest = 1e9, chosen = 0; for (const s of o.along ?? [0]) { const c = close(s); if (c < cheapest) { cheapest = c; chosen = s; } }
  if ((o.along ?? [0]).length > 1) close(chosen);
  // The thumb goes for one place and lies on it, over the fingers and not through them.
  const goal = new V(...thumbAt), rods = F.flatMap((f) => [1, 2, 3].map((k) => { const a = bone(f + k).getWorldPosition(new V()), b = k < 3 ? bone(f + (k + 1)).getWorldPosition(new V()) : a.clone().addScaledVector(a.clone().sub(bone(f + 2).getWorldPosition(new V())).normalize(), 0.018); return new THREE.Line3(a, b); }));
  const pad = skin[`Pulgar3_${side}`], near_ = new V();
  const LIMIT = [[-1.2, 0.3], [-0.45, 0.5], [0, 0.95], [-0.15, 1.15]];
  let best = 1e9, take = null;
  const tryIt = (t) => { g.thumb = t; bend(); let reach = 1e9; const w = bone('Pulgar3').matrixWorld; for (const v of pad) reach = Math.min(reach, q.copy(v).applyMatrix4(w).distanceTo(goal)); if (reach * 0.25 > best) return;
    let hit = 0; for (const k of [2, 3]) { const m = bone(`Pulgar${k}`).matrixWorld; for (const v of skin[`Pulgar${k}_${side}`]) { q.copy(v).applyMatrix4(m); for (const r of rods) { r.closestPointToPoint(q, true, near_); hit = Math.max(hit, 0.0075 - near_.distanceTo(q)); } } }
    const d = [1, 2, 3].map((k) => depth(`Pulgar${k}`)), cost = reach * 0.25 + away(d[2]) * 2.5 + away(d[1]) * 0.5 + into(d[0], 0.003) * 9 + into(d[1], 0.0015) * 14 + into(d[2], 0.0012) * 14 + hit * 8 + 0.002 * (Math.abs(t[0] + 0.35) + Math.abs(t[1]) + Math.abs(t[2] - 0.2) + Math.abs(t[3] - 0.25));
    if (cost < best) { best = cost; take = t; } };
  for (let a = -1.15; a <= 0.25; a += 0.2) for (let b = -0.45; b <= 0.45; b += 0.18) for (const c of [0, 0.3, 0.6, 0.9]) for (const e of [-0.1, 0.25, 0.6, 1]) tryIt([a, b, c, e]);
  for (const s of [0.09, 0.04, 0.02]) for (let i = 0; i < 4; i++) for (const x of [-s, s]) { const t = [...take]; t[i] = Math.min(LIMIT[i][1], Math.max(LIMIT[i][0], t[i] + x)); tryIt(t); }
  g.thumb = take; bend(); const r = (v) => +v.toFixed(3);
  return { grip: { at: g.at.map(r), palm: g.palm, fingers: g.fingers, bends: g.bends.map((b) => b.map(r)), thumb: take.map(r) }, fingers: r(cheapest), thumb: r(best), shift: chosen, palm: r(depth('Mano')), tips: F.map((f) => r(depth(`${f}3`))), ends: r(depth('Pulgar3')) };
};
window.show = (names) => { tool.clear(); for (const n of names) { const m = bag.scene.getObjectByName(n).clone(); m.material = createToolMaterial(new THREE.Color(1.1, 1.1, 1.05), new V(-0.45, 0.8, 0.5)); tool.add(m); } };
window.takeUp = (id, grip, side = 'R', shoulder, elbow) => { const { arm, root } = side === 'R' ? R : Le, S = side === 'R' ? 1 : -1; R.root.visible = side === 'R'; Le.root.visible = side === 'L'; arm.hold(grip, new V(), new THREE.Quaternion(), new V(...(shoulder ?? [S * 0.12, -0.2, 0.36])), new V(...(elbow ?? [S * 0.5, -1, 0]))); root.children[0].position.copy(arm.origin); };
