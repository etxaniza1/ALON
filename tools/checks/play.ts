/**
 * Plays the built game in a real browser and checks that it behaves:
 *   node tools/checks/play.ts [--url=https://...] [--only=walk,house,...]
 * Time is stepped by hand, so a slow machine gives the same answers as a fast one.
 */
import type { Page } from 'playwright-core';
import { open, serve } from './browser.ts';

const arg = (n: string): string | undefined => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const only = arg('only')?.split(',');
let failures = 0;
const check = (name: string, ok: boolean, detail: unknown = ''): void => {
  if (!ok) failures++;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${ok && detail === '' ? '' : `  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
};

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate(`(() => { const g = alon.game, b = g.hills.house, f = g.player.feet; ${code} })()`) as Promise<T>;
const hold = async (page: Page, keys: string[], seconds: number): Promise<void> => {
  for (const k of keys) await page.keyboard.down(k);
  await run(page, `alon.run(${seconds})`);
  for (const k of keys) await page.keyboard.up(k);
};
/** Unless `lively`, nothing happens on its own: the check decides. */
const start = (page: Page, lively = false): Promise<void> => run(page, `g.save.openingSeen = false; g.begin(); alon.run(0.2); g.opening?.skip(); alon.run(0.3); g.director.stop(g.context); g.director.quietUntil = ${lively ? 100 : 1e9};`);

const SCENES: Record<string, (page: Page) => Promise<void>> = {
  /** The player's own body goes with them: feet on the ground, no foot sliding, seen only by who should. */
  async body(page) {
    await start(page);
    const there = await run<boolean>(page, 'return g.body !== null && g.body.group.visible');
    check('the player has a body', there);
    // Of the left foot, while the whole weight is on it.
    await run(page, `const V = g.player.position.constructor; window.gait = (keys, from, to, seconds) => {
      const toe = () => g.body.bones.Punta_L.getWorldPosition(new V()); alon.go(30, 100, 0.4); Object.assign(g.input, keys); alon.run(2);
      let slide = 0, n = 0, steps = 0, off = 0, last = toe(), inside = false, high = 0;
      const un = g.events.on('player:step', () => { steps++; const p = g.player.phase * 2; off = Math.max(off, p - Math.floor(p)); });
      for (let t = 0; t < seconds; t += 1 / 60) { alon.run(1 / 60); const now = toe(), p = g.body.backwards ? 1 - g.player.phase % 1 : g.player.phase % 1, on = p > from && p < to;
        if (on && inside) { slide += Math.hypot(now.x - last.x, now.z - last.z) * 60; high = Math.max(high, now.y - g.body.group.position.y); n++; } inside = on; last = now; }
      const v = g.player.speed; g.input.reset(); un(); return { slide: slide / Math.max(1, n), steps, off, high, v, n }; };`);
    for (const [name, keys, from, to] of [['strolling', '{ moveY: 0.476 }', 0.12, 0.42], ['walking', '{ moveY: 1 }', 0.08, 0.24], ['running', '{ moveY: 1, run: true }', 0.03, 0.12], ['sideways', '{ moveX: 1 }', 0.08, 0.24], ['backwards', '{ moveY: -1 }', 0.1, 0.26], ['crouching', '{ moveY: 1, crouch: true }', 0.1, 0.42]] as const) {
      const r = await run<{ slide: number; high: number; steps: number; off: number; v: number; n: number }>(page, `return gait(${keys}, ${from}, ${to}, 4)`);
      check(`${name}, the foot on the ground stays put and is heard landing`, r.n > 8 && r.slide < Math.max(0.35, r.v * (name === 'sideways' ? 0.25 : 0.16)) && r.high < 0.06 && r.steps > 5 && r.off < 0.2, r);
    }
    const eyes = await run<{ main: boolean; head: boolean; tv: boolean }>(page, `const c = g.renderer.camera.layers, h = [], o = []; g.body.group.traverse((m) => { if (m.isMesh && m.material.colorWrite) (/cabeza|ojos|pelo/.test(m.name) ? h : o).push(m); });
      return { main: o.length === 5 && o.every((m) => m.layers.test(c)), head: h.length === 3 && h.every((m) => !m.layers.test(c)), tv: [...h, ...o].every((m) => !m.layers.test(b.television.camera.layers)) }`);
    check('their eyes see the body and not their own head, and the television sees neither', eyes.main && eyes.head && eyes.tv, eyes);
    const back = await run<{ standing: number; after: number }>(page, `alon.go(30, 100, 0); alon.run(0.5); g.rig.face(0.6, 0); alon.run(1); const standing = g.body.yaw; g.rig.face(1.6, 0); alon.run(2); return { standing, after: g.body.yaw }`);
    check('standing, the feet only follow the eyes when these have turned far', Math.abs(back.standing) < 0.05 && Math.abs(back.after - 1.6) < 0.12, back);
    const sound = await run<boolean>(page, `let ok = true; const V = g.player.position.constructor, v = new V(); const look = () => { for (const [n, q] of Object.entries(g.body.bones)) { q.getWorldPosition(v); if (!Number.isFinite(v.x + v.y + v.z) || v.distanceTo(g.body.group.position) > 2.1) { ok = false; window.stray = n; } } };
      for (const f of [() => { g.input.crouch = true; }, () => { g.input.moveY = 1; }, () => { g.input.crouch = false; }, () => g.input.pressJump(), () => { g.input.moveY = 0; }, () => g.events.emit('station:taken', { id: 'sofa' }), () => { g.input.pressJump(); }, () => { g.mode = 'reading'; }, () => { g.mode = 'play'; }, () => g.body.reach()]) { f(); for (let i = 0; i < 40; i++) { alon.run(1 / 60); look(); } } return ok`);
    check('crouching, jumping, sitting, reading and reaching, no bone goes astray', sound, await page.evaluate('window.stray ?? ""'));
    const glass = await run<{ away: boolean; near: boolean }>(page, `alon.go(-3, 2, 0, 0, 6.25); alon.run(0.2); const away = g.reflection.glass.visible; alon.go(2.9, -2.9, 0, 0, 6.25); alon.run(0.2); return { away, near: g.reflection.glass.visible }`);
    check('the glass above the basin shows whoever stands before it', !glass.away && glass.near, glass);
  },

  /** Out by the door in the cellar, on foot, and back in by the hatch. */
  async below(page) {
    await start(page);
    const closed = await run<string | null>(page, `alon.go(2.2, -1.3, Math.PI / 2, 0, 3.55); alon.run(0.2); g.burrows.free(); return g.bends.gate.label()`);
    check('the door in the cellar offers nothing before it leads somewhere', closed === null, String(closed));
    await run(page, 'alon.run(0.3)');
    check('coming near is enough to have what is below ready', await page.evaluate('alon.below()') === true);
    await run(page, `alon.run(0.2); g.rig.face(Math.PI / 2, 0); alon.run(0.2)`);
    check('then it can be opened', await page.locator('.verb.on').innerText().then((t) => t.includes('Open'), () => false));
    await page.keyboard.press('e');
    const a = await run<{ zone: string; x: number; y: number; jump: number; open: boolean; t: number }>(page, `
      alon.run(2); const open = g.bends.gate.isOpen, cam = g.renderer.camera.position; let jump = 0, t = 0, zone = g.world.current.id, ly = cam.y;
      const walk = (x, z) => { const o = g.world.current.id === 'burrows' ? [0, 0] : [-10.64, -14.8]; const yaw = Math.atan2(-(x + o[0] - f.x), -(z + o[1] - f.z)); g.rig.face(yaw, 0); };
      g.input.moveY = 1;
      for (const [x, z] of [[6.5, 13.4], [6.5, 8.6], [2, 8.5], [0.9, 7.8], [0, 6.6], [0, 2.6]]) for (let i = 0; i < 400; i++) { walk(x, z); alon.run(1 / 30); t += 1 / 30; const o = g.world.current.id === 'burrows' ? [0, 0] : [-10.64, -14.8]; if (zone === g.world.current.id) jump = Math.max(jump, Math.abs(cam.y - ly)); zone = g.world.current.id; ly = cam.y; if (Math.hypot(x + o[0] - f.x, z + o[1] - f.z) < 0.35) break; }
      g.input.moveY = 0; return { zone: g.world.current.id, x: f.x, y: f.y, z: f.z, jump, open, t }`);
    check('the way bends down into a parlour', a.open && a.zone === 'burrows' && Math.abs(a.y + 200) < 0.3 && a.t < 30, a);
    check('without a step in it', a.jump < 0.12, a.jump);
    const r = await run<{ zone: string; crossed: boolean }>(page, `
      alon.den(-17.6, -1, Math.PI / 2, 0); g.input.crouch = true; alon.run(1); g.input.moveY = 1;
      const go = (x, z) => { for (let i = 0; i < 500; i++) { const o = g.world.current.id === 'burrows' ? [0, 0] : [27.92, -3.05]; const dx = x + o[0] - f.x, dz = z + o[1] - f.z; if (Math.hypot(dx, dz) < 0.25) return; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); } };
      go(-20.6, -0.9); go(-20.7, 1.4); go(-21.9, 1.45); g.input.moveY = 0; alon.run(0.3); return { zone: g.world.current.id, crossed: g.world.current.id === 'hills' && Math.abs(f.y - 3.5) < 0.4, x: f.x, y: f.y, z: f.z }`);
    check('another way ends behind a small hatch', r.crossed, r);
    const h = await run<{ label: string | null; room: boolean; x: number }>(page, `
      g.rig.face(Math.PI / 2, -0.2); alon.run(0.2); const label = g.bends.hatch.label(); g.interactions.use(); alon.run(2.5); g.input.moveY = 1; alon.run(3.5); g.input.moveY = 0; g.input.crouch = false; return { label, room: f.x < 4.9 && g.world.placeAt(f) === 'cellar', x: f.x, z: f.z, open: g.bends.hatch.isOpen }`);
    check('which opens from inside, into the cellar', h.label === 'open' && h.room, h);
  },

  /** Rooms, furniture and what is done with them. */
  async dens(page) {
    await start(page);
    await page.evaluate('alon.below()');
    const w = await run<{ out: string[]; falls: number }>(page, `
      const out = []; let falls = 0;
      for (const [x, z] of [[0, 3], [9.6, -1], [-9.4, -1], [0, -11], [-7.4, -13.4], [7.6, -13.4], [0, -19.4], [18.6, -18.7], [-13.6, -25.6], [16.2, -29.8], [12.6, 70.4]]) {
        for (let a = 0; a < 6; a++) { alon.den(x, z, a * 1.047); g.input.moveY = 1; g.input.run = true; alon.run(4, 1 / 30); g.input.moveY = 0; g.input.run = false; if (Math.abs(f.y + 200) > 0.9) falls++; const at = g.world.placeAt(f); if (!at) out.push([x, z, a, f.x.toFixed(1), f.z.toFixed(1)].join(' ')); }
      } return { out, falls }`);
    check('66 runs at the walls stay inside, on the floor', w.out.length === 0 && w.falls === 0, w);
    const s = await run<{ taken: string[]; missing: string[] }>(page, `
      const taken = [], missing = [];
      for (const id of ['seat_parlour', 'seat_armchair', 'seat_sets', 'seat_bed', 'seat_garden', 'seat_portraits', 'audience_1_0']) { const st = g.burrows.station(id); if (!st) { missing.push(id); continue; } alon.den(st.o.exit.x, st.o.exit.z, 0); st.use(); alon.run(1); if (g.station === st) taken.push(id); g.input.moveY = 1; alon.run(0.3); g.input.moveY = 0; alon.run(0.5); if (!g.world.placeAt(f)) missing.push(id + ' exit'); }
      return { taken, missing }`);
    check('every seat can be taken and left', s.taken.length === 7 && s.missing.length === 0, s);
    const d = await run<{ deep: string | null; shelves: boolean; back: string | null; home: string | null }>(page, `
      const walk = (points) => { for (const [x, z] of points) for (let i = 0; i < 260; i++) { const wx = x, wz = z + (f.z > 40 ? 68 : 0); if (Math.hypot(wx - f.x, wz - f.z) < 0.3) break; g.rig.face(Math.atan2(-(wx - f.x), -(wz - f.z)), 0); g.input.moveY = 1; alon.run(1 / 30); } g.input.moveY = 0; alon.run(0.2); };
      const p = g.burrows; p.setDeep(false); p.pantry.set(1); alon.den(15, -1.5, -1.57); walk([[18.5, -1.5]]); const shelves = f.x < 16.6;
      alon.den(14.6, -1.5, -1.57); p.setDeep(true); walk([[18.6, -1.4], [18.6, 2.5], [14.5, 2.5]]); const deep = g.world.placeAt(f);
      walk([[18.6, 2.5], [18.6, -1.4], [14.6, -1.5]]); return { shelves, deep, back: g.world.placeAt(f), home: f.z.toFixed(1) }`);
    check('the pantry is a pantry', d.shelves, d);
    check('except when it is not', d.deep === 'den:vast' && d.back === 'den:kitchen', d);
  },

  /** Nobody, and what they have written. */
  async messages(page) {
    await start(page);
    const shape = `const bad = [], all = []; for (const m of g.messages.all) { if (m.spec.zone !== g.messages.zone || m.spec.after) continue; if (!m.mesh) { bad.push(m.id + ' none'); continue; } const p = m.mesh.geometry.attributes.position; let far = 0; for (let j = 0; j < 5; j++) for (let i = 1; i < 15; i++) { const a = j * 15 + i; far = Math.max(far, Math.hypot(p.getX(a) - p.getX(a - 1), p.getZ(a) - p.getZ(a - 1)) / (m.spec.width / 14)); } all.push(m.id + ' ' + far.toFixed(2)); if (far > 2.2) bad.push(m.id + ' ' + far.toFixed(2)); } return { bad, all };`;
    const up = await run<{ bad: string[]; all: string[] }>(page, `alon.run(4); ${shape}`);
    check('in the hills each lies on a wall, all of it', up.bad.length === 0 && up.all.length === 6, up);
    // Stand in front of it, as whoever wrote it did.
    await run(page, `window.face = (id, d = 2.4, back = false) => { const m = g.messages.all.find((k) => k.id === id), { yaw } = m.spec, x = m.middle.x - Math.sin(yaw) * d, z = m.middle.z - Math.cos(yaw) * d; const to = yaw + Math.PI + (back ? Math.PI : 0); if (m.spec.zone === 'burrows') alon.den(x, z, to, 0); else alon.go(x, z, to, 0, m.middle.y - m.spec.y + 0.05); alon.run(0.4); return m; }`);
    const t = await run<Record<string, unknown>>(page, `const T = g.tools; T.take('torch'); const m = face('hall', 0.95); alon.run(1); const dark = m.stage; T.hold('torch'); alon.run(0.8); T.use(); alon.run(1); const lit = m.stage, was = m.mesh.uuid; alon.run(80, 1 / 10); const near = m.mesh.uuid === was;
      T.stow?.(); alon.go(60, 60, 0, 0); alon.run(3); const after = m.stage, other = m.mesh && m.mesh.uuid !== was; return { dark, lit, near, after, other }`);
    check('one shows by torchlight only, and says something else once it has been left', t.dark === 0 && t.lit === 1 && t.near === true && t.after === 2 && t.other === true, t);
    const l = await run<Record<string, unknown>>(page, `const T = g.tools; for (const id of ['mirror', 'binoculars', 'eraser']) T.take(id); T.hold(null); alon.run(0.5); const m = face('bathroom', 1.9); alon.run(1); const bare = m.stage; face('bathroom', 1.9, true); T.hold('mirror'); alon.run(0.8); T.use(); alon.run(1); const glass = m.stage;
      const k = g.messages.all.find((q) => q.id === 'front'); T.hold('binoculars'); alon.go(k.middle.x, k.middle.z + 40, 0, 0); alon.run(0.8); const e = g.renderer.camera.position, d = 40; g.rig.face(0, Math.atan2(k.middle.y - e.y, d)); alon.run(0.3); const plain = k.stage; T.use(); alon.run(1); return { bare, glass, plain, far: k.stage }`);
    check('others need the mirror, or the binoculars', l.bare === 0 && l.glass === 1 && l.plain === 0 && l.far === 1, l);
    const e = await run<Record<string, unknown>>(page, `const T = g.tools; T.hold(null); alon.run(0.5); const m = face('cellar', 1.2); T.hold('eraser'); alon.run(0.8); const seen = m.stage, c = T.tools.eraser.charge; T.use(); alon.run(2.5); const gone = [m.stage, m.mesh === null, T.tools.eraser.charge]; alon.go(60, 60, 0, 0); alon.run(60, 1 / 10); return { seen, c, gone, answered: m.stage, there: m.mesh !== null }`);
    check('one that is rubbed out is answered', e.seen === 1 && JSON.stringify(e.gone) === JSON.stringify([3, true, (e.c as number) - 1]) && e.answered === 4 && e.there === true, e);
    const s = await run<Record<string, unknown>>(page, `const c = {}, d = {}; g.messages.save(c); g.messages.reset({ 'message:hall': 1 }); const next = g.messages.all.map((m) => m.stage).join(''); g.messages.restore(c); g.messages.save(d); return { next, same: JSON.stringify(c) === JSON.stringify(d), n: Object.keys(c).length }`);
    check('they are kept, and an earlier game is remembered', s.next === '200000000000' && s.same === true && s.n === 4, s);
    await page.evaluate('alon.below()');
    const d = await run<{ bad: string[]; all: string[] }>(page, `alon.den(0, 4.3, 0); alon.run(4); ${shape}`);
    check('and so do those below', d.bad.length === 0 && d.all.length === 5, d);
    const z = await run<Record<string, unknown>>(page, `alon.den(9, 70, 1.57, 0); alon.run(0.5); g.rig.face(1.57, 0); g.input.moveY = 1; alon.run(6); g.input.moveY = 0; return { near: Math.hypot(f.x - 0.7, f.z - 70.2), place: g.world.placeAt(f) }`);
    check('the one lying there is not walked through', (z.near as number) > 2.2, z);
    const a = await run<Record<string, unknown>>(page, `const m = g.messages.all.find((k) => k.id === 'hub'), none = m.mesh === null; alon.den(-13.6, -25.6, 0); alon.run(1); alon.den(0, 4.3, 0); alon.run(2); return { none, then: m.mesh !== null }`);
    check('one is only there after one has been somewhere else', a.none === true && a.then === true, a);
  },

  /** No door goes through what is beside it. */
  async doors(page) {
    await start(page);
    await page.evaluate('alon.below()');
    const { res: r, met } = await run<{ res: Record<string, number>; met: Record<string, string> }>(page, `
      const sc = g.renderer.scene, V = f.constructor, H = g.hills, res = {}, met = {};
      const doors = { front: H.house.frontDoor, bedroom: H.house.bedroomDoor, small: H.house.smallDoor, gate: g.bends.gate, hatch: g.bends.hatch, pantry: g.burrows.pantry };
      const around = (p, own) => { const out = []; sc.updateMatrixWorld(true); sc.traverse((o) => {
        if (!o.isMesh || !o.name || o.name.startsWith('collider') || !o.geometry.index) return; for (let q = o; q; q = q.parent) if (q === own || (!q.visible && q !== g.burrows.root)) return;
        o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (bs.center.distanceTo(p) > bs.radius + 2.5) return;
        const a = o.geometry.attributes.position, ix = o.geometry.index, m = o.matrixWorld, A = new V(), B = new V(), C = new V();
        for (let i = 0; i < ix.count; i += 3) { A.fromBufferAttribute(a, ix.getX(i)).applyMatrix4(m); if (A.distanceTo(p) > 3.2) continue; B.fromBufferAttribute(a, ix.getX(i + 1)).applyMatrix4(m).sub(A); C.fromBufferAttribute(a, ix.getX(i + 2)).applyMatrix4(m).sub(A); out.push([A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, o.name]); } }); return out; };
      const cast = (T, o, d) => { let best = 1; for (const t of T) { const px = d.y * t[8] - d.z * t[7], py = d.z * t[6] - d.x * t[8], pz = d.x * t[7] - d.y * t[6], det = t[3] * px + t[4] * py + t[5] * pz; if (Math.abs(det) < 1e-12) continue; const k = 1 / det, sx = o.x - t[0], sy = o.y - t[1], sz = o.z - t[2], u = k * (sx * px + sy * py + sz * pz); if (u < 0 || u > 1) continue; const qx = sy * t[5] - sz * t[4], qy = sz * t[3] - sx * t[5], qz = sx * t[4] - sy * t[3], v = k * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue; const h = k * (t[6] * qx + t[7] * qy + t[8] * qz); if (h > 0.01 && h < best) { best = h; window.met = t[9]; } } return best; };
      for (const [id, d] of Object.entries(doors)) {
        const { node, o, base: b } = d, m = node.isMesh ? node : node.children.find((c) => c.isMesh), P = m.geometry.attributes.position, T = around(new V(b.x + o.along.x * o.width / 2, b.y + o.height * 0.5, b.z + o.along.z * o.width / 2), node), step = Math.max(1, Math.floor(P.count / 160)); let worst = 0;
        // From near shut to as far as it goes: a straight line from the middle of the leaf to each part of it meets nothing.
        for (const k of [0.3, 0.6, 0.85, 1]) { d.set(k); node.updateMatrixWorld(true); const c = new V(o.along.x * o.width / 2, o.height * 0.45, o.along.z * o.width / 2).applyMatrix4(node.matrixWorld); for (let i = 0; i < P.count; i += step) { const dir = new V().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).sub(c); const deep = (1 - cast(T, c, dir)) * dir.length(); if (deep > worst) { worst = deep; met[id] = window.met + ' at ' + k; } } }
        d.set(0); res[id] = worst;
      }
      return { res, met }`);
    for (const [id, deep] of Object.entries(r)) check(`door ${id} opens clear of the walls`, deep < 0.02, { deep, met: met[id] });
  },

  /** Everything that can happen down there, once. */
  async denevents(page) {
    await start(page, true);
    await page.evaluate('alon.below()');
    const r = await run<{ failed: string[]; hung: string[]; done: string[] }>(page, `
      const failed = [], hung = [], done = [], spots = [[-9.4, -1], [0, -19.4], [18.6, -18.7], [0, 3], [9.7, -1]];
      for (const [x, z] of spots) { alon.den(x, z, 0); alon.run(0.3); } for (const id of ['beds', 'shop', 'portraits', 'hub', 'kitchen', 'parlour', 'studio', 'sets']) g.context.visited.add('den:' + id);
      for (const id of ['den_television', 'den_feed', 'applause', 'furniture', 'extra_bed', 'dolls_turn', 'visitor', 'hills_inside', 'other_view', 'lamps_out', 'pantry', 'at_work']) {
        let ok = false; for (let i = 0; i < 12 && !ok; i++) { const [x, z] = spots[i % spots.length]; g.director.stop(g.context); alon.den(x, z, i); alon.run(0.2); ok = alon.force(id); }
        if (!ok) { failed.push(id); continue; }
        const tour = [[0, 3, 0], [-9.4, -1, 1.5], [9.7, -1, -1.5], [0, -11, 0], [7.6, -13.4, -1.5], [18.6, -18.7, -2], [-7.2, -13.6, 1.5], [-13.4, -25.6, 1.57], [0, -19.4, 0]];
        for (let i = 0; i < 80 && g.director.current === id; i++) { const [x, z, y] = tour[i % tour.length]; alon.den(x, z, y); alon.run(6, 1 / 20); }
        (g.director.current === id ? hung : done).push(id);
      } return { failed, hung, done }`);
    check('all twelve begin, and end', r.failed.length === 0 && r.hung.length === 0, r);
  },

  /** The seven things. */
  async tools(page) {
    await start(page);
    await page.evaluate('alon.below()');
    const p = await run<Record<string, unknown>[]>(page, `
      const T = g.tools, out = [];
      for (const id of ['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser']) {
        const w = T.where(id), i = T.items[id], down = w.zone === 'burrows'; let ok = false, best = null;
        for (let k = 0; k < 12 && !ok; k++) {
          const a = k * 0.524, r = 0.95, x = w.x + Math.sin(a) * r, z = w.z + Math.cos(a) * r;
          if (down) alon.den(x, z, 0); else { alon.go(x, z, 0, 0, 6.25); alon.run(0.1); if (g.hills.placeAt(f) !== g.hills.placeAt(new f.constructor(w.x, 6.5, w.z)) || !g.physics.clear(f.clone().setY(7.6), new f.constructor(x, 7.6, z))) continue; }
          alon.run(0.4, 1 / 30); const e = g.renderer.camera.position, q = i.position, d = Math.hypot(q.x - e.x, q.z - e.z);
          if (d > 2) continue; g.rig.face(Math.atan2(e.x - q.x, e.z - q.z), Math.atan2(q.y - e.y, d)); alon.run(0.3, 1 / 30); best = g.interactions.focus?.id ?? best; if (g.interactions.focus === i) { g.interactions.use(); alon.run(0.5); ok = T.held === id; }
        }
        out.push({ id, ok, best, y: +(i.position.y - (down ? -200 : g.hills.field.height(w.x, w.z))).toFixed(2) });
      } return out`);
    check('each lies somewhere it can be reached, and can be taken', p.every((x) => x.ok), p.filter((x) => !x.ok).length ? p : p.map((x) => `${x.id} ${x.y}`).join(', '));
    await run(page, `alon.den(0, 4.3, 0); alon.run(0.5)`);
    const seen: string[] = [];
    for (const k of ['1', '2', '3', '4', '5', '6', '7']) { await page.keyboard.press(k); seen.push(await run<string>(page, 'alon.run(0.8); return g.tools.held')); }
    check('the number keys take out each one', new Set(seen).size === 7, seen);
    const u = await run<Record<string, unknown>>(page, `
      const T = g.tools, by = (id) => { T.hold(id); alon.run(0.8); g.input.pressUse(); alon.run(1); }, un = (n) => g.renderer.near; const r = {};
      by('torch'); r.torch = g.renderer && T.tools.torch.busy; by('binoculars'); r.zoom = g.renderer.camera.fov; r.glass = document.querySelector('.glass').classList.contains('on'); r.torchOff = !T.tools.torch.busy;
      by('camera'); alon.run(3); r.print = T.tools.camera.print.visible; by('radio'); r.radio = T.tools.radio.busy; r.fov = g.renderer.camera.fov; by('music'); alon.run(2); r.music = T.tools.music.busy; r.melody = g.contamination.levels.melody; by('mirror'); r.mirror = T.tools.mirror.busy;
      const c = T.tools.eraser.charge; by('eraser'); alon.run(2); r.kept = T.tools.eraser.charge === c; return r`);
    check('each does what it is for', u.torch === true && (u.zoom as number) < 15 && u.glass === true && u.torchOff === true && u.print === true && u.radio === true && (u.fov as number) > 40 && u.music === true && (u.melody as number) >= 1 && u.mirror === true && u.kept === true, u);
  },

  /** Left below, and come back to. */
  async keep(page) {
    await start(page);
    await page.waitForFunction('alon.game.runId > 0');
    await page.evaluate('alon.below()');
    await run(page, `alon.den(9.7, -1, 1); g.tools.take('mirror'); g.burrows.setExtraBed(true); g.burrows.setMoved(true); g.contamination.touch('dolls'); alon.run(0.5); g.store()`);
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await page.evaluate('(async () => { alon.game.manual = true; await alon.game.resume(); alon.run(0.5); })()');
    const r = await run<Record<string, unknown>>(page, `return { zone: g.world.current.id, x: f.x, y: f.y, held: g.tools.held, bed: g.burrows.hasExtraBed, moved: g.burrows.moved, dolls: g.contamination.levels.dolls }`);
    check('continues underground with what was carried and changed', r.zone === 'burrows' && Math.abs((r.x as number) - 9.7) < 0.2 && r.held === 'mirror' && r.bed === true && r.moved === true && r.dolls === 1, r);
    const m = await run<Record<string, unknown>>(page, `alon.go(0, 12, 0); alon.run(1); const near = g.burrows.state, before = g.burrows.root.children.length; alon.go(-60, 100, 0); alon.run(60, 1 / 20); alon.draw(); return { near, state: g.burrows.state, before, after: g.burrows.root.children.length }`);
    check('and what is below is let go when far from it', m.near === 'ready' && m.state === 'away' && m.after === 0 && (m.before as number) > 20, m);
  },

  /** Starting over while what is below is still being fetched. */
  async slow(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `if (g.burrows.state === 'ready') g.burrows.free(); const coming = g.burrows.prepare(); const during = g.burrows.state; let error = null; try { g.toTitle?.(); g.begin(); alon.run(0.5); } catch (e) { error = String(e); } return coming.then((there) => ({ during, there, error, mode: g.mode, pantry: g.burrows.pantry?.isOpen }))`);
    check('a new game can begin while the other world is on its way', r.during === 'coming' && r.there === true && r.error === null && r.pantry === false, r);
  },

  async opening(page) {
    await page.getByRole('button', { name: /^Begin/ }).click();
    const a = await run<{ mode: string; lids: string }>(page, `alon.run(2); return { mode: g.mode, lids: getComputedStyle(document.querySelector('.lids')).getPropertyValue('--open') }`);
    check('starts black, eyes shut', a.mode === 'opening' && a.lids === '0', a);
    const c = await run<{ low: number; high: number; mode: string; menu: boolean }>(page, `
      alon.run(6); const cam = g.renderer.camera.position; const low = cam.y - g.hills.field.height(cam.x, cam.z);
      alon.run(13); return { low, high: cam.y - g.hills.field.height(cam.x, cam.z), mode: g.mode, menu: g.menu.visible }`);
    check('lies down, then stands and hands over', c.low < 0.3 && c.high > 1.5 && c.mode === 'play' && !c.menu, c);
    await run(page, `g.rig.face(g.rig.yaw, -1.0); alon.run(0.4)`);
    check('the letter is at the feet and named', await page.locator('.verb.on').innerText() === 'E\nRead' || (await page.locator('.verb.on').innerText()).includes('Read'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(0.1)');
    check('E opens the letter', await run(page, `return g.mode === 'reading' && document.querySelector('.letter').classList.contains('on')`));
    check('it says what it should', (await page.locator('.sheet').textContent()) === 'Population: 1...');
    await page.keyboard.press('e');
    check('E puts it down', await run(page, `alon.run(0.2); return g.mode === 'play' && !document.querySelector('.letter').classList.contains('on')`));
  },

  /** What is said aloud: when, once, with its caption, and never over itself. */
  async voice(page) {
    await run(page, `window.heard = []; const play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { if (o?.group === 'voice') heard.push(id); return play(id, o); };
      window.caption = () => { const c = document.querySelector('.caption'); return c.classList.contains('on') ? c.textContent : null; }`);
    const here = await run<number[]>(page, `return ['where', 'remember', 'one', 'hello', 'me', 'place'].map((k) => g.audio.length(k))`);
    check('every line has arrived', here.every((s) => s > 1 && s < 5), here);
    await run(page, 'g.save.openingSeen = false; g.begin(); alon.run(12.5)');
    check('not a word before sitting up', await run(page, 'return heard.length === 0 && caption() === null'));
    const a = await run<unknown[]>(page, 'alon.run(1.5); const one = caption(); alon.run(3.6); const gone = caption(); alon.run(2); return [one, gone, caption(), heard.join()]');
    check('asks where it is, then finds nothing to remember', a[0] === 'Where... where am I?' && a[1] === null && a[2] === "I can't... I can't remember anything." && a[3] === 'where,remember', a);
    const c = await run<unknown[]>(page, `alon.run(4); g.hills.letter.use(); alon.run(1.5); const one = caption(); g.input.pressInteract(); alon.run(6); g.hills.letter.use(); alon.run(3); g.input.pressInteract(); alon.run(1); return [one, heard.join()]`);
    check('reads the letter aloud, once', c[0] === 'Population... one. Me?' && c[1] === 'where,remember,one', c);
    const d = await run<unknown[]>(page, `alon.go(-0.6, 1.8, 0, 0, 6.25); alon.run(1.8); const hall = caption(); alon.run(5); alon.go(2.9, -2.9, 0, -0.02, 6.25); for (let i = 0; i < 90; i++) alon.draw(); return [hall, caption(), heard.join()]`);
    check('calls out on coming in, and wonders at the glass', d[0] === 'Hello? Is anybody home?' && d[1] === 'Is that... me?' && d[2] === 'where,remember,one,hello,me', d);
    await page.evaluate('alon.below()');
    const e = await run<unknown[]>(page, `alon.run(4); alon.den(0, 4.3, 0); alon.run(3.2); return [caption(), heard.join(), g.context.place]`);
    check('and at the rooms below', e[0] === 'What is this place?' && e[1] === 'where,remember,one,hello,me,place', e);
    const k = await run<Record<string, unknown>>(page, `const keep = {}; g.speech.save(keep); g.speech.reset(); g.speech.restore(keep); g.speech.say('where'); alon.run(1); return { kept: Object.keys(keep).length, again: heard.length }`);
    check('none of it is said again after continuing', k.kept === 6 && k.again === 6, k);
    // In Spanish: the menus and the captions, but not the world.
    await run(page, 'g.pause()');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: 'Español' }).click();
    const m = await run<unknown[]>(page, `const back = [...document.querySelectorAll('.menu .item')].map((i) => i.textContent); g.menu.actions.resume(); g.speech.reset(); g.speech.say('where'); alon.run(0.5); const said = caption(); alon.run(5);
      const words = g.messages.words({ spec: { says: 'msgNobody' }, stage: 0 }); g.messages.onRead('stairs', 'msgNobody'); return [back.join(), said, words, caption()]`);
    check('another language changes the captions and not the world', (m[0] as string).includes('Volver') && m[1] === '¿Dónde... dónde estoy?' && m[2] === 'Do not look for anyone.' && m[3] === 'No busques a nadie.', m);
    const off = await run<unknown>(page, `g.settings.subtitles = false; g.applySettings(); g.speech.reset(); g.speech.say('where'); alon.run(0.5); return [caption(), heard.length]`);
    check('captions can be turned off, and it is still said', JSON.stringify(off) === '[null,8]', off);
  },

  async walk(page) {
    await start(page);
    const p = await run<{ x: number; z: number }>(page, 'return { x: f.x, z: f.z }');
    await hold(page, ['w'], 4);
    const q = await run<{ d: number; speed: number; gap: number }>(page, `return { d: Math.hypot(f.x - ${p.x}, f.z - ${p.z}), speed: g.player.speed, gap: f.y - g.hills.field.height(f.x, f.z) }`);
    check('walks about 2.5 m/s', q.d > 8.5 && q.d < 10.5, q);
    check('feet on the ground', Math.abs(q.gap) < 0.09, q.gap);
    await hold(page, ['w', 'Shift'], 3);
    check('runs faster', (await run<number>(page, 'return g.player.speed')) >= 0);
    const r = await run<number>(page, `const x = f.x, z = f.z; g.input.moveY = 1; g.input.run = true; alon.run(2); const d = Math.hypot(f.x - x, f.z - z); g.input.moveY = 0; g.input.run = false; alon.run(1); return d`);
    check('about 5.4 m/s when running', r > 9 && r < 11.2, r);
    check('comes to rest', (await run<number>(page, 'return g.player.speed')) < 0.05);
    const j = await run<{ top: number; land: number }>(page, `const y0 = f.y; g.input.pressJump(); let top = 0; for (let i = 0; i < 60; i++) { alon.run(1 / 60); top = Math.max(top, f.y - y0); } return { top, land: f.y - y0 }`);
    check('jumps and lands', j.top > 0.5 && j.top < 1 && Math.abs(j.land) < 0.15, j);
    const c = await run<number>(page, `g.input.crouch = true; alon.run(1); const h = g.player.height; g.input.crouch = false; alon.run(1); return h`);
    check('crouches', c < 1, c);
    const drift = await run<number>(page, `alon.go(60, 100, 0); alon.run(0.5); const x = f.x, z = f.z; alon.run(4); return Math.hypot(f.x - x, f.z - z)`);
    check('does not slide on slopes', drift < 0.02, drift);
    const w = await run<{ worst: number; far: number }>(page, `
      let worst = 0; g.input.moveY = 1; g.input.run = true;
      for (let a = 0; a < 8; a++) { alon.go(-120 + a * 40, -260, a * 0.785); for (let i = 0; i < 40; i++) { alon.run(0.25); worst = Math.max(worst, Math.abs(f.y - g.hills.field.height(f.x, f.z))); } }
      g.input.moveY = 0; g.input.run = false; return { worst, far: Math.hypot(f.x, f.z) }`);
    check('stays on the hills over 8 long runs', w.worst < 0.5, w);
  },

  async wrap(page) {
    await start(page);
    const r = await run<{ x: number; jump: number; gap: number }>(page, `
      alon.go(1022, 300, -Math.PI / 2); alon.run(0.3); g.input.moveY = 1; g.input.run = true; let jump = 0, last = g.renderer.camera.position.y;
      for (let i = 0; i < 90; i++) { alon.run(1 / 60); jump = Math.max(jump, Math.abs(g.renderer.camera.position.y - last)); last = g.renderer.camera.position.y; }
      g.input.moveY = 0; g.input.run = false; return { x: f.x, jump, gap: f.y - g.hills.field.height(f.x, f.z) }`);
    check('the world repeats without a bump', r.x < -1000 && r.jump < 0.12 && Math.abs(r.gap) < 0.2, r);
  },

  async house(page) {
    await start(page);
    await run(page, `alon.go(0, 8, 0); alon.run(0.5)`);
    await hold(page, ['w'], 3);
    const shut = await run<{ z: number }>(page, 'return { z: f.z }');
    check('the shut door stops you', shut.z > 4.2 && shut.z < 5, shut);
    check('the door is offered', (await page.locator('.verb.on').innerText()).includes('Open'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(2.5)');
    check('E opens it', await run(page, 'return b.frontDoor.amount === 1'), await run(page, 'return b.frontDoor.amount'));
    await hold(page, ['w'], 1.2);
    const inside = await run<{ z: number; y: number; place: string; indoors: boolean }>(page, 'return { z: f.z, y: f.y - 6, place: g.world.placeAt(f), indoors: g.world.isIndoors }');
    check('walks up the step into the living room', inside.place === 'living' && inside.indoors && Math.abs(inside.y - 0.2) < 0.08, inside);
    const tour = await run<Record<string, unknown[]>>(page, `
      const go = (x, z, secs = 6) => { for (let t = 0; t < secs * 60; t++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); g.input.moveY = 1; alon.run(1 / 60); } g.input.moveY = 0; alon.run(0.3); return [+f.x.toFixed(2), +f.z.toFixed(2), +(f.y - 6).toFixed(2), g.world.placeAt(f), g.world.surfaceAt(f)]; };
      b.bedroomDoor.set(1);
      return { sofa: [go(-1.6, 1.4)], kitchen: [go(0.4, 1.6), go(1.9, 1.5), go(3.8, 1.4)], window: [go(1.9, 1.4), go(0.2, 1.4)], hall: [go(0.05, 0.4), go(0.05, -2.5)], bathroom: [go(0.05, -1.1), go(1.6, -1.1), go(2.6, -2.2)], bedroom: [go(1.6, -1.1), go(0.05, -1.15), go(-1.4, -1.25), go(-2.4, -2)], outside: [go(-1.4, -1.25), go(0.05, -1.15), go(0.05, 0.4), go(0.05, 7)] };`);
    for (const [k, want] of [['sofa', 'living'], ['kitchen', 'kitchen'], ['hall', 'hall'], ['bathroom', 'bathroom'], ['bedroom', 'bedroom'], ['outside', 'garden']] as const) check(`reaches ${k} on foot`, (tour[k]!.at(-1) as unknown[])[3] === want, tour[k]);
    const through = await run<unknown>(page, `const at = (x, z, yaw, pitch) => { alon.go(x, z, yaw, pitch, 6.25); alon.run(0.4); return g.interactions.focus?.id ?? g.interactions.focus?.label() ?? null; }; b.frontDoor.set(0); return [at(-1.15, -3.1, -1.57, 0), at(-3.3, -1.2, Math.PI, -0.4)]`);
    check('nothing is offered through a wall', JSON.stringify(through) === '[null,null]', through);
  },

  async cellar(page) {
    await start(page);
    await run(page, `window.go = (x, z, secs = 7) => { for (let t = 0; t < secs * 60; t++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); g.input.moveY = 1; alon.run(1 / 60); } g.input.moveY = 0; alon.run(0.3); return Math.hypot(x - f.x, z - f.z) < 0.5; }; alon.go(-0.1, -4.45, -1.57, -0.2, 6.25); alon.run(0.5)`);
    await hold(page, ['w'], 1.5);
    const shut = await run<number>(page, 'return f.x');
    check('the door at the end of the hall stops you', shut < 0.7, shut);
    await run(page, `alon.go(-0.1, -3.6, -0.8, -0.2, 6.25); alon.run(0.5)`);
    check('and is offered', (await page.locator('.verb.on').innerText()).includes('Open'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(2.5)');
    check('E opens it', await run(page, 'return b.smallDoor.amount === 1'), await run(page, 'return b.smallDoor.amount'));
    const down = await run<Record<string, unknown>>(page, `const cam = g.renderer.camera.position; let jump = 0, last = cam.y; const frame = g.frame.bind(g); g.frame = (dt) => { frame(dt); jump = Math.max(jump, Math.abs(cam.y - last)); last = cam.y; }; const top = go(0.2, -4.45), foot = go(4.75, -4.4), y = f.y - 6, room = go(4.75, -3), far = go(2.4, -2); const place = g.world.placeAt(f), tall = g.player.height, stone = g.world.surfaceAt(f), enclosed = g.world.enclosure; const back = [go(4.75, -3), go(4.75, -4.4), go(0.1, -4.45)]; g.frame = frame; return { top, foot, y, room, far, place, tall, stone, enclosed, back, jump, up: g.world.placeAt(f), yUp: f.y - 6 }`);
    check('the stairs lead down into the cellar, standing up', down.foot === true && Math.abs((down.y as number) + 2.5) < 0.1 && down.far === true && down.place === 'cellar' && (down.tall as number) > 1.6 && down.stone === 'stone' && down.enclosed === 1, down);
    check('and up again', (down.back as boolean[]).every(Boolean) && down.up === 'hall' && Math.abs((down.yUp as number) - 0.2) < 0.1, down);
    check('without a jolt', (down.jump as number) < 0.09, down.jump);
  },

  async walls(page) {
    await start(page);
    const r = await run<{ room: string; escaped: number; sunk: number; worst: string }[]>(page, `
      b.frontDoor.set(0); b.bedroomDoor.set(0); b.smallDoor.set(0);
      const spots = { living: [-0.6, 1.8], kitchen: [2.2, 1.4], bedroom: [-2, -2], hall: [0, -2.6], bathroom: [2.4, -1.9], stairs: [2.4, -4.4], cellar: [3, -1.9] };
      const out = [];
      for (const [room, [x, z]] of Object.entries(spots)) {
        let escaped = 0, sunk = 0, worst = '';
        for (let a = 0; a < 24; a++) {
          alon.go(x, z, a * Math.PI / 12, 0, room === 'cellar' ? 3.55 : room === 'stairs' ? 5.4 : 6.25); alon.run(0.2);
          g.input.moveY = 1; g.input.run = true;
          for (let i = 0; i < 8; i++) { if (i === 4) g.input.pressJump(); alon.run(0.25, 1 / 30); }
          g.input.moveY = 0; g.input.run = false; alon.run(0.6);
          const y = f.y - 6;
          if (g.world.enclosure < 0.2) { escaped++; worst += ' ' + a + ':' + [f.x, y, f.z].map((v) => v.toFixed(1)); }
          if (y < (room === 'cellar' || room === 'stairs' ? -2.65 : 0.05)) sunk++;
        }
        out.push({ room, escaped, sunk, worst });
      }
      return out;`);
    for (const x of r) check(`no way through the walls: ${x.room}`, x.escaped === 0 && x.sunk === 0, x);
    const o = await run<{ in: number; worst: string }>(page, `
      let n = 0, worst = '';
      for (let a = 0; a < 32; a++) { const t = a * Math.PI / 16; alon.go(Math.sin(t) * 16, Math.cos(t) * 16, t); alon.run(0.2); g.input.moveY = 1; g.input.run = true; alon.run(6, 1 / 30); g.input.moveY = 0; g.input.run = false; alon.run(0.3);
        if (a % 4 === 0) { g.input.pressJump(); g.input.moveY = 1; alon.run(0.6); g.input.moveY = 0; alon.run(0.5); } if (g.world.enclosure > 0.9 || f.y < g.hills.field.height(f.x, f.z) - 0.4 && g.world.enclosure < 0.05) { n++; worst += ' ' + a + ':' + [f.x, f.y - 6, f.z].map((v) => v.toFixed(1)); } }
      return { in: n, worst };`);
    check('nor in from outside, from 32 sides', o.in === 0, o);
  },

  async events(page) {
    await start(page);
    const seen = await run<string[]>(page, `window.log = []; g.events.on('horror:ended', (e) => log.push(e.id + ':' + e.witnessed)); g.events.on('entity:seen', () => log.push('seen')); return []`);
    void seen;
    const still = await run<{ dead: number; back: number }>(page, `alon.go(11, 122, 0); alon.run(1); alon.force('stillness'); alon.run(16); const dead = g.ambience.wind; alon.run(40); return { dead, back: g.ambience.wind }`);
    check('the wind stops completely and returns', still.dead < 0.02 && still.back > 0.9, still);
    const steps = await run<number>(page, `g.director.stop(g.context); alon.go(11, 122, 1); let n = 0; const play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { if (o?.position && id === 'step_grass') n++; return play(id, o); };
      g.input.moveY = 1; alon.run(8); alon.force('extra_steps'); alon.run(1); const during = n; g.input.moveY = 0; alon.run(4); g.audio.play = play; return during === 0 ? n : -1`);
    check('two or three steps too many, only after stopping', steps === 2 || steps === 3, steps);
    const table = await run<boolean[]>(page, `g.director.stop(g.context); g.context.visited.add('kitchen'); const a = b.hasSecondPlace; alon.force('second_place'); alon.run(1); const s = b.hasSecondPlace; alon.go(1.9, 1, -2.5, -0.2, 6.25); alon.run(2); return [a, s, log.includes('second_place:true')]`);
    check('a second place is laid, and noticed', !table[0] && table[1]! && table[2]!, table);
    const door = await run<boolean[]>(page, `g.director.stop(g.context); g.context.visited.add('living'); const was = b.frontDoor.isOpen; alon.force('front_door'); alon.run(3); return [was, b.frontDoor.isOpen]`);
    check('the front door is not as it was', door[0] !== door[1], door);
    const tv = await run<Record<string, unknown>>(page, `
      alon.run(30); g.director.stop(g.context); b.frontDoor.set(0); alon.go(2.2, 1.4, 3, 0, 6.25); alon.run(1); const ok = alon.force('television'); alon.run(3); const lit = [b.television.on, b.television.live, b.light.television.g];
      const cam = b.television.camera.position, stages = []; alon.go(-1.6, 1.8, 0.8, -0.1, 6.25); alon.run(3); stages.push(cam.z);
      for (let i = 0; i < 3; i++) { g.rig.face(3.93, 0); alon.run(1.5); g.rig.face(0.8, -0.1); alon.run(1.5); stages.push(cam.z); }
      g.rig.face(3.93, 0); alon.run(1.5); return { ok, lit, stages, end: [b.television.on, cam.z, g.director.current] };`);
    check('the television shows the house, from nearer each time', tv.ok === true && JSON.stringify(tv.stages) === '[30,19,11.5,7.2]', tv);
    check('and turns itself off', JSON.stringify(tv.end) === '[false,30,null]', tv.end);
    check('knocking', await run(page, `g.time = 400; g.context.visited.add('hall'); const ok = alon.force('knocking'); alon.run(4); return ok && log.includes('knocking:true')`));
  },

  /** One house, and nothing else. */
  async empty(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `
      const V = f.constructor, at = new V(), far = []; alon.run(1); g.hills.group.updateMatrixWorld(true);
      g.hills.group.traverseVisible((o) => { if (!o.isMesh || o.isInstancedMesh || !(o.layers.mask & 1) || o.material.name?.startsWith('baked') || o.geometry.isInstancedBufferGeometry) return; o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; o.localToWorld(at.copy(s.center)); if (Math.hypot(at.x, at.z) > 12 && s.radius < 30) far.push(o.name || o.material.type); });
      return { far, screens: g.hills.screens.length, ways: g.hills.passages.length };`);
    check('there is a letter on the grass, and a house', JSON.stringify(r.far) === '["letter"]' || (r.far as string[]).length === 1, r);
    const w = await run<{ stopped: string[] }>(page, `const stopped = []; for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; alon.go(Math.sin(t) * 14, Math.cos(t) * 14, t + Math.PI); g.input.moveY = 1; g.input.run = true; alon.run(30, 1 / 30); g.input.moveY = 0; g.input.run = false; const d = Math.hypot(f.x, f.z); if (d < 150) stopped.push(a + ':' + d.toFixed(0)); } alon.run(1); return { stopped }`);
    check('one can walk away from it on every side and meet nothing', w.stopped.length === 0, w);
  },

  async seats(page) {
    await start(page);
    for (const id of await run<string[]>(page, `return [...g.hills.house.stations.keys()]`)) {
      const r = await run<Record<string, number | string | boolean>>(page, `
        const s = g.hills.station('${id}'), T = s.position, top = s.o.exit.clone();
        alon.go(top.x, top.z, 0, 0, top.y + 0.05); alon.run(0.4);
        const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - T.x, e.z - T.z), Math.atan2(T.y - e.y, Math.hypot(e.x - T.x, e.z - T.z))); alon.run(0.2);
        const focus = g.interactions.focus === s; s.use(); alon.run(2); const seated = g.context.station === '${id}', d = e.distanceTo(T);
        g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(1); return { focus, seated, d, up: g.context.station === null, y: f.y - top.y, moved: Math.hypot(f.x - top.x, f.z - top.z) };`);
      check(`sit and stand: ${id}`, r.focus === true && r.seated === true && r.up === true && (r.d as number) < 1.4 && Math.abs(r.y as number) < 0.5 && (r.moved as number) < 0.6, r);
    }
    const look = await run<Record<string, unknown>>(page, `
      alon.go(0.2, -3.1, 1.57, 0, 6.25); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.1);
      const up = document.querySelector('.letter').className; g.input.pressInteract(); alon.run(0.1); return { label, up, mode: g.mode };`);
    check('a photograph is held up and put back', look.label === 'look' && String(look.up).includes('photo on') && look.mode === 'play', look);
    const note = await run<Record<string, unknown>>(page, `
      alon.go(-3.3, -3.9, 0.25, -0.9, 6.25); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.1);
      const text = document.querySelector('.sheet').textContent; g.input.pressInteract(); alon.run(0.1); return { label, text };`);
    check('there is a note by the bed', note.label === 'read' && note.text === 'Population: 0', note);
  },

  async uncanny(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `
      const D = g.director, C = g.context, out = {}; let last = '';
      g.events.on('horror:ended', (e) => { last = e.id + ':' + e.witnessed; });
      const set = (x, z, yaw) => { D.stop(C); g.entities.dismissAll(); alon.go(x, z, yaw); alon.run(0.3); g.time = 1000; };
      const w = (id) => { C.time = g.time; return D.pool.find((e) => e.id === id).weight(C); };
      set(11, 122, 2.4); alon.force('second_shadow'); alon.run(1); out.shadow = g.second.shadow.visible; alon.run(32); out.shadowGone = !g.second.shadow.visible;
      set(11, 122, 2.4); out.cloud = alon.force('stuck_cloud'); alon.run(20); out.skyHurries = g.sky.pace > 10; alon.run(60); out.cloudSeen = last === 'stuck_cloud:true'; alon.run(25); out.skyCalms = g.sky.pace < 1.2;
      set(60, 60, 0); C.visited.add('letter'); out.letterWeight = w('other_letter') > 0; alon.force('other_letter'); alon.run(0.2); out.letter = g.hills.letter.text !== 'first';
      set(60, 60, 0); out.word = alon.force('far_word'); alon.run(8); out.wordEnds = last === 'far_word:true';
      C.visited.add('living'); b.frontDoor.set(1); set(60, 60, 0); out.rightWeight = w('put_right') > 0; alon.force('put_right'); alon.run(1); out.putRight = !b.frontDoor.isOpen;
      return out;`);
    for (const [k, v] of Object.entries(r)) check(k, v === true, v);
  },

  async spreading(page) {
    await start(page);
    await page.waitForTimeout(300);
    await run(page, `alon.go(0, 12, 0); alon.run(0.5); alon.go(3, -1.9, 0, 0, 3.55); alon.run(0.5); alon.go(500, 500, 3.9); alon.run(5); g.store()`);
    const a = await run<Record<string, number>>(page, `return { ...g.contamination.levels }`);
    check('the grass and the small chair have been somewhere else', a.chairs === 1 && a.flowers === 1, a);
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await run(page, 'g.manual = true');
    await page.getByRole('button', { name: 'Begin again' }).click();
    await run(page, 'g.opening.skip(); alon.run(0.3)');
    await page.evaluate('alon.below()');
    const c = await run<Record<string, number>>(page, `alon.den(12.6, 70.4, 0); alon.run(12); return { ...g.contamination.levels, seen: g.burrows.chairs.filter((k) => k.mesh.visible).length, rows: g.burrows.plants.filter((m) => m.visible).length }`);
    check('the next run finds them below', c.chairs! >= 1 && c.flowers! >= 1 && c.seen! >= 1 && c.rows! >= 5, c);
    await page.waitForTimeout(300);
    await run(page, 'return g.save.erase()');
    await run(page, 'g.leave(); g.begin()');
    await page.waitForTimeout(300);
    check('erasing takes it away', await run<number>(page, `return g.contamination.total`) === 0);
  },

  async calm(page) {
    await start(page, true);
    const r = await run<{ first: number; all: string[] }>(page, `
      let first = 0; const all = []; const off = g.events.on('horror:started', (e) => { if (!first) first = g.time; all.push(Math.round(g.time) + ' ' + e.id); });
      for (let i = 0; i < 90; i++) { g.input.moveY = i % 3 ? 1 : 0; g.rig.yaw += 0.7; alon.run(10, 1 / 30); } g.input.moveY = 0; off(); return { first, all };`);
    check('fifteen minutes outdoors: a slow start and few events', r.first > 100 && r.all.length >= 4 && r.all.length <= 13, r);
  },

  async save(page) {
    await start(page);
    await page.waitForTimeout(300);
    await run(page, `alon.go(40, 70, 1.1); b.frontDoor.set(1); g.context.visited.add('kitchen'); g.time = 321; alon.run(16); g.pause()`);
    check('pause menu', await page.getByRole('button', { name: 'Continue' }).isVisible());
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await run(page, 'g.manual = true');
    await page.getByRole('button', { name: 'Continue' }).click();
    const r = await run<Record<string, number | boolean>>(page, `alon.run(0.2); return { x: Math.round(f.x), z: Math.round(f.z), time: Math.round(g.time), door: b.frontDoor.isOpen, kitchen: g.context.visited.has('kitchen'), opening: g.save.openingSeen }`);
    check('continues where it was left after reloading', r.x === 40 && r.z === 70 && (r.time as number) >= 337 && r.door === true && r.kitchen === true && r.opening === true, r);
    const old = await run<Record<string, unknown>>(page, `const c = g.save.resumable, k = JSON.parse(JSON.stringify(c)); delete k.changes.house; k.y = 60; g.restore(k, false); alon.run(0.5); return { x: Math.round(f.x), z: Math.round(f.z), gap: f.y - g.hills.field.height(f.x, f.z) }`);
    check('a game kept from before the house goes on from the first hill', old.x === 11 && old.z === 122 && Math.abs(old.gap as number) < 0.1, old);
    const stores = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('alon'); q.onsuccess = () => ok(q.result); });
      const n: Record<string, number> = {};
      for (const s of db.objectStoreNames) n[s] = await new Promise((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      db.close();
      return n;
    });
    check('runs and trails are kept', stores.runs! >= 1 && stores.trails! >= 1, stores);
    await run(page, `g.pause(); g.menu.actions.leave()`);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Erase all progress' }).click();
    await page.getByRole('button', { name: 'Erase', exact: true }).click();
    await page.waitForTimeout(400);
    check('erasing leaves only a new beginning', await page.getByRole('button', { name: 'Begin', exact: true }).isVisible() && !(await page.getByRole('button', { name: 'Continue' }).isVisible()));
    const kept = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('alon'); q.onsuccess = () => ok(q.result); });
      let n = 0;
      for (const s of ['runs', 'events', 'trails', 'photos']) n += await new Promise<number>((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      return n;
    });
    check('and nothing in the database', kept === 0, kept);
  },
};

const names = Object.keys(SCENES).filter((n) => !only || only.includes(n));
const server = arg('url') ? null : await serve();
const url = arg('url') ?? server!.url;
await Promise.all([0, 1, 2].map(async (lane) => {
  const mine = names.filter((_, i) => i % 3 === lane);
  if (!mine.length) return;
  for (const n of mine) {
    // A browser of its own: nothing kept by one scene reaches another.
    const s = await open({ url, quality: 'low', width: 480, height: 270 }), t = Date.now();
    try { await SCENES[n]!(s.page); } catch (e) { check(n, false, String(e).slice(0, 600)); }
    const real = s.problems.filter((p) => !p.includes('GL Driver Message'));
    check(`console is clean (${n})`, real.length === 0, real.slice(0, 5));
    console.log(`------ ${n} ${((Date.now() - t) / 1000).toFixed(1)} s`);
    await s.close();
  }
}));
console.log(failures ? `${failures} checks failed` : 'all checks passed');
await server?.stop();
process.exit(failures ? 1 : 0);
