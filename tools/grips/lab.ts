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

window.fit = (id, side, names, thumbAt, o = {}) => {
  const loose = side === 'R' ? R : Le, { arm, root } = loose, T = trianglesOf(names), skin = skinOf(loose), g = { ...GRIPS[id], at: [...GRIPS[id].at], bends: [0, 1, 2, 3].map(() => [0, 0, 0]), thumb: [0, 0, 0] };
  const S = side === 'R' ? 1 : -1, F = ['Indice', 'Corazon', 'Anular', 'Menique'], bone = (n) => root.getObjectByName(`${n}_${side}`);
  const place = () => { arm.hold(g, new V(), new THREE.Quaternion(), new V(...(o.shoulder ?? [S * 0.12, -0.2, 0.36])), new V(...(o.elbow ?? [S * 0.5, -1, 0]))); root.children[0].position.copy(arm.origin); root.updateMatrixWorld(true); };
  const q = new V(), depth = (bones) => { let d = 1e9; for (const b of bones) { const w = bone(b).matrixWorld; for (const v of skin[`${b}_${side}`] ?? []) d = Math.min(d, distance(T, q.copy(v).applyMatrix4(w))); } return d; };
  // The flesh at the root of a finger gives; its end does not.
  const skinDeep = o.deep ?? -0.0012, soft = o.soft ?? -0.0045, n = new V(...g.palm).normalize();
  // The palm first: from further off, until it touches; then the fingers, joint by joint. Tried a little further in and out along the fingers.
  const along = new V(...g.fingers).normalize(), first = new V(...g.at), lim = o.limit ?? [1.35, 1.6, 0.95], open = o.open ?? -0.3;
  const close = (shift) => {
    const base = first.clone().addScaledVector(along, shift), put = (k) => { const p = base.clone().addScaledVector(n, k); g.at = [p.x, p.y, p.z]; place(); };
    g.bends = F.map(() => [open, 0.05, 0.05]);
    if (o.slide !== false) { let k = -0.05; put(k); while (k < 0.03 && depth(['Mano']) > (o.palm ?? 0.0005) && depth(F.map((f) => f + 1)) > (o.deep ?? -0.0012) && depth(F.flatMap((f) => [f + 2, f + 3])) > 0) { k += 0.0015; put(k); } } else put(0);
    F.forEach((f, i) => { for (let j = 0; j < 3; j++) { const moved = [1, 2, 3].slice(j).map((k) => f + k); let a = j ? 0.05 : open; for (;;) { g.bends[i][j] = a + 0.06; place(); if (depth(moved.filter((m) => !m.endsWith('1'))) < skinDeep || (j === 0 && depth([f + 1]) < soft) || a + 0.06 > lim[j]) { g.bends[i][j] = a; place(); break; } a += 0.06; } } });
    const total = g.bends.map((x) => x[0] + x[1] + x[2]); let cost = Math.max(0, depth(['Mano'])) * 1.5;
    F.forEach((f, i) => { cost += Math.min(0.03, Math.max(0, depth([f + 3]))) + 0.5 * Math.min(0.03, Math.max(0, depth([f + 2]))); if (i) cost += 0.012 * Math.max(0, Math.abs(total[i] - total[i - 1]) - 0.35); });
    return cost;
  };
  let least = 1e9, chosen = 0; const tries = o.along ?? [0];
  for (const s of tries) { const c = close(s); if (c < least) { least = c; chosen = s; } }
  if (tries.length > 1) close(chosen);
  // The thumb goes for one place, and lies on it.
  const goal = new V(...thumbAt); let best = 1e9, take = null;
  const tip = () => { const w = bone('Pulgar3').matrixWorld, vs = skin[`Pulgar3_${side}`]; let d = 1e9; for (const v of vs) d = Math.min(d, q.copy(v).applyMatrix4(w).distanceTo(goal)); return d; };
  const tryIt = (a, b, c) => { g.thumb = [a, b, c]; place(); const reach = tip(); if (reach * 0.5 > best) return; const d = depth(['Pulgar1', 'Pulgar2', 'Pulgar3']), cost = reach * 0.5 + Math.max(0, d) * 1.5 + Math.max(0, -0.001 - d) * 14 + 0.003 * (Math.abs(a) + Math.abs(b) + Math.abs(c)); if (cost < best) { best = cost; take = [a, b, c]; } };
  for (let a = -1; a <= 1; a += 0.2) for (let b = -0.6; b <= 1; b += 0.2) for (const c of [-0.15, 0.2, 0.55, 0.9]) tryIt(a, b, c);
  for (const s of [0.1, 0.05]) { const [a, b, c] = take; for (const x of [-s, 0, s]) for (const y of [-s, 0, s]) for (const z of [-s, 0, s]) tryIt(a + x, b + y, c + z); }
  g.thumb = take; place(); const r = (v) => +v.toFixed(3);
  return { grip: { at: g.at.map(r), palm: g.palm, fingers: g.fingers, bends: g.bends.map((b) => b.map(r)), thumb: take.map(r) }, cost: r(best), closed: r(least), shift: chosen, palm: r(depth(['Mano'])) };
};
window.show = (names) => { tool.clear(); for (const n of names) { const m = bag.scene.getObjectByName(n).clone(); m.material = createToolMaterial(new THREE.Color(1.1, 1.1, 1.05), new V(-0.45, 0.8, 0.5)); tool.add(m); } };
window.takeUp = (id, grip, side = 'R', shoulder, elbow) => { const { arm, root } = side === 'R' ? R : Le, S = side === 'R' ? 1 : -1; R.root.visible = side === 'R'; Le.root.visible = side === 'L'; arm.hold(grip, new V(), new THREE.Quaternion(), new V(...(shoulder ?? [S * 0.12, -0.2, 0.36])), new V(...(elbow ?? [S * 0.5, -1, 0]))); root.children[0].position.copy(arm.origin); };
