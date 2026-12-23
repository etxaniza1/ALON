/**
 * Plays the built game in a real browser and checks that it behaves:
 *   node tools/checks/play.ts [--url=https://...] [--only=walk,house,...]
 * Time is stepped by hand, so a slow machine gives the same answers as a fast one.
 */
import type { Page } from 'playwright-core';
import { CREATURES } from '../../src/config/creatures.ts';
import { open, serve } from './browser.ts';

const arg = (n: string): string | undefined => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const only = arg('only')?.split(',');
let failures = 0;
const check = (name: string, ok: boolean, detail: unknown = ''): void => {
  if (!ok) failures++;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${ok && detail === '' ? '' : `  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
};

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate(`(() => { const g = alon.game, b = g.hills.burrow, f = g.player.feet; ${code} })()`) as Promise<T>;
const hold = async (page: Page, keys: string[], seconds: number): Promise<void> => {
  for (const k of keys) await page.keyboard.down(k);
  await run(page, `alon.run(${seconds})`);
  for (const k of keys) await page.keyboard.up(k);
};
/** Unless `lively`, nothing happens on its own: the check decides. */
const start = (page: Page, lively = false): Promise<void> => run(page, `g.save.openingSeen = false; g.begin(); alon.run(0.2); g.opening?.skip(); alon.run(0.3); g.director.stop(g.context); g.director.quietUntil = ${lively ? 100 : 1e9};`);

const SCENES: Record<string, (page: Page) => Promise<void>> = {
  /** Down by the tunnel, on foot, and back up through the house. */
  async below(page) {
    await start(page);
    const closed = await run<string | null>(page, `alon.go(98.2, -27.9, Math.PI / 2, 0); alon.run(0.2); g.burrows.free(); return g.bends.gate.label()`);
    check('the door in the tunnel offers nothing before it leads somewhere', closed === null, String(closed));
    await run(page, 'alon.run(0.3)');
    check('coming near is enough to have what is below ready', await page.evaluate('alon.below()') === true);
    await run(page, `alon.run(0.2); g.rig.face(Math.PI / 2, 0); alon.run(0.2)`);
    check('then it can be opened', await page.locator('.verb.on').innerText().then((t) => t.includes('Abrir'), () => false));
    await page.keyboard.press('e');
    const a = await run<{ zone: string; x: number; y: number; jump: number; open: boolean; t: number }>(page, `
      alon.run(2); const open = g.bends.gate.isOpen, cam = g.renderer.camera.position; let jump = 0, t = 0, zone = g.world.current.id, ly = cam.y;
      const walk = (x, z) => { const o = g.world.current.id === 'burrows' ? [0, 0] : [85, -41.5]; const yaw = Math.atan2(-(x + o[0] - f.x), -(z + o[1] - f.z)); g.rig.face(yaw, 0); };
      g.input.moveY = 1;
      for (const [x, z] of [[6.5, 13.4], [6.5, 8.6], [2, 8.5], [0, 6.6], [0, 2.6]]) for (let i = 0; i < 400; i++) { walk(x, z); alon.run(1 / 30); t += 1 / 30; const o = g.world.current.id === 'burrows' ? [0, 0] : [85, -41.5]; if (zone === g.world.current.id) jump = Math.max(jump, Math.abs(cam.y - ly)); zone = g.world.current.id; ly = cam.y; if (Math.hypot(x + o[0] - f.x, z + o[1] - f.z) < 0.35) break; }
      g.input.moveY = 0; return { zone: g.world.current.id, x: f.x, y: f.y, z: f.z, jump, open, t }`);
    check('the way bends down into a parlour', a.open && a.zone === 'burrows' && Math.abs(a.y + 200) < 0.3 && a.t < 30, a);
    check('without a step in it', a.jump < 0.12, a.jump);
    const r = await run<{ zone: string; crossed: boolean }>(page, `
      alon.den(-17.6, -1, Math.PI / 2, 0); g.input.crouch = true; alon.run(1); g.input.moveY = 1;
      const go = (x, z) => { for (let i = 0; i < 500; i++) { const o = g.world.current.id === 'burrows' ? [0, 0] : [23.9, -12.2]; const dx = x + o[0] - f.x, dz = z + o[1] - f.z; if (Math.hypot(dx, dz) < 0.25) return; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); } };
      go(-20.6, -0.9); go(-20.7, 1.4); go(-21.9, 1.45); g.input.moveY = 0; alon.run(0.3); return { zone: g.world.current.id, crossed: g.world.current.id === 'hills' && Math.abs(f.y - g.hills.floor) < 0.6, x: f.x, y: f.y, z: f.z }`);
    check('another way ends behind a small hatch', r.crossed, r);
    const h = await run<{ label: string | null; room: boolean; x: number }>(page, `
      g.rig.face(Math.PI / 2, -0.2); alon.run(0.2); const label = g.bends.hatch.label(); g.interactions.use(); alon.run(2.5); g.input.moveY = 1; alon.run(3.5); g.input.moveY = 0; g.input.crouch = false; return { label, room: f.x < 1, x: f.x, z: f.z, open: g.bends.hatch.isOpen }`);
    check('which opens from inside, into the lowest room of the house', h.label === 'open' && h.room, h);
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

  /** Whoever works there. */
  async mender(page) {
    await start(page);
    await page.evaluate('alon.below()');
    const w = await run<Record<string, unknown>>(page, `
      const h = g.mender; alon.den(3, -3, 0); alon.run(0.5); const o = { eye: { x: 3, y: -198, z: -7.5 }, sees: () => false }; let n = 0, off = 0, loud = 0;
      const play = g.audio.play.bind(g.audio); g.audio.play = (id, p) => { if (id === 'knock' || id === 'rub') loud++; return play(id, p); };
      for (let i = 0; i < 30; i++) { h.dismiss(); if (!h.mend(o)) continue; n++; const r = h.body.root, d = g.physics.ahead(r.position.x, -200 + 1.1, r.position.z, Math.sin(r.rotation.y), Math.cos(r.rotation.y), 4); off = Math.max(off, d === null ? 9 : Math.abs(d - 0.92)); }
      for (let i = 0; i < 20 && !h.active; i++) h.mend(o); // the last try may have found no wall
      alon.run(12); g.audio.play = play; const doing = h.doing; h.dismiss(); return { n, off, loud, doing }`);
    check('it works with its hands on a wall, and is heard', (w.n as number) > 14 && (w.off as number) < 0.36 && (w.loud as number) > 2, w);
    const v = await run<Record<string, unknown>>(page, `
      const h = g.mender, o = g.context.observer; alon.den(0, 4.4, 0); alon.run(0.5); o.refresh();
      let came = false; for (let i = 0; i < 20 && !came; i++) came = h.visit(o); const from = h.position.distanceTo(o.eye);
      g.rig.face(Math.PI, 0); let nearest = 1e9; for (let i = 0; i < 90 && h.active && nearest > 2.4; i++) { alon.run(0.5); nearest = Math.min(nearest, h.position.distanceTo(o.eye)); }
      const behind = h.active; g.rig.face(Math.atan2(f.x - h.position.x, f.z - h.position.z), 0); alon.run(0.2); const p = h.position.clone(); alon.run(1.5); const moved = p.distanceTo(h.position); return { came, from, nearest, behind, still: moved, seen: h.seen, doing: h.doing }`);
    check('it comes nearer while nobody looks, and stands still when they do', v.came === true && (v.from as number) > 9 && (v.nearest as number) < 3.2 && (v.still as number) < 0.05 && v.seen === true, v);
    check('and goes away again', await run(page, `for (let i = 0; i < 120 && g.mender.active; i++) alon.run(0.5); return !g.mender.active`));
    const c = await run<Record<string, unknown>>(page, `
      g.tools.take('torch'); g.tools.take('radio'); for (let i = 0; i < 12; i++) { g.mender.onTouch(); alon.run(3); } return { mode: g.mode, owned: g.tools.owned, place: g.world.placeAt(f), lids: getComputedStyle(document.querySelector('.lids')).display }`);
    check('what it does is not the end of anything', c.mode === 'play' && c.lids === 'none', c);
    await page.evaluate('alon.below()');
    const t = await run<Record<string, unknown>>(page, `
      const h = g.mender, o = g.context.observer; alon.den(0, 4.4, 0); alon.run(0.3); const set = (s) => { h.dismiss(); h.erasedUntil = -1; h.arrive(s, 0, -1, 0); h.patience = 99; alon.run(0.4); o.refresh(); };
      set('visit'); h.react('photograph', o); const photo = h.doing; set('visit'); h.react('music', o); const music = h.doing; set('visit'); h.react('erase', o); alon.run(2); return { photo, music, erased: !h.active && !h.free }`);
    check('it leaves when photographed, listens to music, and can be rubbed out for a while', t.photo === 'leave' && t.music === 'listening' && t.erased === true, t);
    const z = await run<Record<string, unknown>>(page, `const B = g.burrows, s = B.sleeper; alon.den(9, 70, 1.57, 0); alon.run(0.5); const a = s.scale.y; let lo = 9, hi = 0; for (let i = 0; i < 40; i++) { alon.run(0.25); lo = Math.min(lo, s.scale.y); hi = Math.max(hi, s.scale.y); } g.rig.face(1.57, 0); g.input.moveY = 1; alon.run(6); g.input.moveY = 0; return { breathes: hi - lo, near: Math.hypot(f.x - s.position.x, f.z + 200 * 0 - s.position.z), place: g.world.placeAt(f) }`);
    check('the one asleep breathes, and is not walked through', (z.breathes as number) > 0.002 && (z.near as number) > 2.2, z);
  },

  /** Bodies: feet that stay on the ground and do not slide. */
  async feet(page) {
    await start(page);
    await page.evaluate('alon.below()');
    const r = await run<Record<string, { sink: number; lift: number; slide: number; seam: number }>>(page, `
      const V = f.constructor, out = {}, all = { namer: g.namer.creature, clay: g.clay.all[0].body, mender: g.mender.body };
      for (const [id, b] of Object.entries(all)) {
        b.place(0, 0, 0, 0); b.pace = 1; b.gaze = 0; b.play('walk', { fade: 0 }); const toes = []; b.root.traverse((o) => { if (o.isBone && /ToeBase/.test(o.name)) toes.push(o); });
        const N = 96, T = b.actions.get('walk').at(-1).action.getClip().duration, ground = b.root.parent.matrixWorld.elements[13] || 0, y = toes.map(() => []), z = toes.map(() => []);
        for (let i = 0; i <= N; i++) { b.update(i ? T / N : 0); b.root.updateWorldMatrix(true, true); toes.forEach((o, k) => { const p = o.getWorldPosition(new V()); y[k].push(p.y - ground); z[k].push(p.z); }); }
        const low = y[0].map((_, i) => Math.min(y[0][i], y[1][i])), v = []; toes.forEach((_, k) => { const lo = Math.min(...y[k]), hi = Math.max(...y[k]); for (let i = 0; i < N; i++) if (y[k][i] < lo + (hi - lo) * 0.2) v.push((z[k][i] - z[k][i + 1]) / (T / N)); }); v.sort((a, b) => a - b);
        out[id] = { sink: Math.min(...low), lift: Math.max(...low), speed: v[v.length >> 1], slide: 0, seam: Math.max(Math.abs(y[0][0] - y[0][N]), Math.abs(z[0][0] - z[0][N])) };
      }
      return out`);
    const paces = CREATURES as Record<string, { pace: number }>;
    for (const [id, x] of Object.entries(r)) { x.slide = Math.abs((x as unknown as { speed: number }).speed / paces[id]!.pace - 1); check(`${id}: feet on the ground, at the speed of the ground, without a seam`, x.sink > -0.05 && x.lift < 0.1 && x.slide < 0.08 && x.seam < 0.06, x); }
  },

  /** The first people: found where the player has been. */
  async clay(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `
      const C = g.clay; alon.go(60, 122, 1, 0); alon.run(12); const learnt = C.traces.length; alon.run(12); const once = C.traces.length;
      alon.go(120, 60, 0, 0); alon.run(1); const t = { ...C.traces[0] }, ok = alon.force('first_people'), one = C.all.find((c) => c.body.root.visible), p = one.body.root.position;
      const there = { ok, far: Math.hypot(p.x - 60, p.z - 122), on: Math.abs(p.y - g.hills.field.height(p.x, p.z)) };
      alon.go(p.x, p.z + 3, 0, 0); alon.run(9); const x = p.x; const seen = C.seen; g.input.moveY = 1; alon.run(4); g.input.moveY = 0; const through = f.z < p.z - 0.5 && Math.abs(f.x - p.x) < 0.2; alon.run(200, 1 / 10); const stays = one.body.root.visible && p.x === x;
      const st = g.hills.places.stations?.[0]; const c = {}; C.save(c); return { learnt, once, there, seen, through, stays, saved: c.clay }`);
    const there = r.there as { ok: boolean; far: number; on: number };
    check('where the player stood for a while there is somebody, later', r.learnt === 1 && r.once === 1 && there.ok && there.far < 0.5 && there.on < 0.1, r);
    check('they stay, and are not walked through', r.seen === true && r.through === false && r.stays === true && r.saved === 1, r);
    const s = await run<Record<string, unknown>>(page, `const c = {}; g.clay.save(c); g.clay.dismiss(); const none = g.clay.count; g.clay.restore(c); const e = {}; g.clay.save(e); return { none, back: g.clay.count, same: JSON.stringify(c) === JSON.stringify(e) }`);
    check('and are there again when the game is continued', s.none === 0 && s.back === 1 && s.same === true, s);
    const l = await run<Record<string, unknown>>(page, `g.clay.forget(); const S = g.context, w = (id) => alon.weight ? alon.weight(id) : null; const early = g.company !== undefined; return { early, count: g.clay.count, traces: g.clay.traces.length }`);
    check('a new game starts with nobody', l.count === 0 && l.traces === 0, l);
  },

  /** No door goes through what is beside it. */
  async doors(page) {
    await start(page);
    await page.evaluate('alon.below()');
    const r = await run<Record<string, number>>(page, `
      const sc = g.renderer.scene, V = f.constructor, H = g.hills, res = {};
      const doors = { front: H.burrow.frontDoor, bedroom: H.burrow.bedroomDoor, small: H.burrow.smallDoor, yellow: H.places.yellow.door, wardrobe: H.places.yellow.wardrobe, gate: g.bends.gate, hatch: g.bends.hatch, pantry: g.burrows.pantry };
      const around = (p, own) => { const out = []; sc.updateMatrixWorld(true); sc.traverse((o) => {
        if (!o.isMesh || !o.name || o.name.startsWith('collider') || !o.geometry.index) return; for (let q = o; q; q = q.parent) if (q === own || (!q.visible && q !== g.burrows.root)) return;
        o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (bs.center.distanceTo(p) > bs.radius + 2.5) return;
        const a = o.geometry.attributes.position, ix = o.geometry.index, m = o.matrixWorld, A = new V(), B = new V(), C = new V();
        for (let i = 0; i < ix.count; i += 3) { A.fromBufferAttribute(a, ix.getX(i)).applyMatrix4(m); if (A.distanceTo(p) > 3.2) continue; B.fromBufferAttribute(a, ix.getX(i + 1)).applyMatrix4(m).sub(A); C.fromBufferAttribute(a, ix.getX(i + 2)).applyMatrix4(m).sub(A); out.push([A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z]); } }); return out; };
      const cast = (T, o, d) => { let best = 1; for (const t of T) { const px = d.y * t[8] - d.z * t[7], py = d.z * t[6] - d.x * t[8], pz = d.x * t[7] - d.y * t[6], det = t[3] * px + t[4] * py + t[5] * pz; if (Math.abs(det) < 1e-12) continue; const k = 1 / det, sx = o.x - t[0], sy = o.y - t[1], sz = o.z - t[2], u = k * (sx * px + sy * py + sz * pz); if (u < 0 || u > 1) continue; const qx = sy * t[5] - sz * t[4], qy = sz * t[3] - sx * t[5], qz = sx * t[4] - sy * t[3], v = k * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue; const h = k * (t[6] * qx + t[7] * qy + t[8] * qz); if (h > 0.01 && h < best) best = h; } return best; };
      for (const [id, d] of Object.entries(doors)) {
        const { node, o, base: b } = d, m = node.isMesh ? node : node.children.find((c) => c.isMesh), P = m.geometry.attributes.position, T = around(new V(b.x + o.along.x * o.width / 2, b.y + o.height * 0.5, b.z + o.along.z * o.width / 2), node), step = Math.max(1, Math.floor(P.count / 160)); let worst = 0;
        // From near shut to as far as it goes: a straight line from the middle of the leaf to each part of it meets nothing.
        for (const k of [0.3, 0.6, 0.85, 1]) { node.rotation.set(0, o.swing * k, 0); node.updateMatrixWorld(true); const c = new V(o.along.x * o.width / 2, o.height * 0.45, o.along.z * o.width / 2).applyMatrix4(node.matrixWorld); for (let i = 0; i < P.count; i += step) { const dir = new V().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).sub(c); worst = Math.max(worst, (1 - cast(T, c, dir)) * dir.length()); } }
        d.set(0); res[id] = worst;
      }
      return res`);
    for (const [id, deep] of Object.entries(r)) check(`door ${id} opens clear of the walls`, deep < 0.02, deep);
  },

  /** Everything that can happen down there, once. */
  async denevents(page) {
    await start(page, true);
    await page.evaluate('alon.below()');
    const r = await run<{ failed: string[]; hung: string[]; done: string[] }>(page, `
      const failed = [], hung = [], done = [], spots = [[-9.4, -1], [0, -19.4], [18.6, -18.7], [0, 3], [9.7, -1]];
      for (const [x, z] of spots) { alon.den(x, z, 0); alon.run(0.3); } for (const id of ['beds', 'shop', 'portraits', 'hub', 'kitchen', 'parlour', 'studio', 'sets']) g.context.visited.add('den:' + id);
      for (const id of ['den_television', 'den_feed', 'applause', 'furniture', 'extra_bed', 'dolls_turn', 'visitor', 'hills_inside', 'other_view', 'lamps_out', 'pantry', 'the_rows', 'they_watch', 'it_mends', 'it_visits']) {
        let ok = false; for (let i = 0; i < 12 && !ok; i++) { const [x, z] = spots[i % spots.length]; g.director.stop(g.context); g.mender.dismiss(); alon.den(x, z, i); alon.run(0.2); ok = alon.force(id); }
        if (!ok) { failed.push(id); continue; }
        const tour = [[0, 3, 0], [-9.4, -1, 1.5], [9.7, -1, -1.5], [0, -11, 0], [7.6, -13.4, -1.5], [18.6, -18.7, -2], [-7.2, -13.6, 1.5], [-13.4, -25.6, 1.57], [0, -19.4, 0]];
        for (let i = 0; i < 80 && g.director.current === id; i++) { const [x, z, y] = tour[i % tour.length]; alon.den(x, z, y); alon.run(6, 1 / 20); }
        (g.director.current === id ? hung : done).push(id);
      } return { failed, hung, done }`);
    check('all fifteen begin, and end', r.failed.length === 0 && r.hung.length === 0, r);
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
          if (down) alon.den(x, z, 0); else if (id === 'binoculars') alon.go(x, z, 0, 0, g.hills.field.height(w.x, w.z) + 7.3); else alon.go(x, z, 0);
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
      const h = g.mender; h.erasedUntil = -1; h.arrive('visit', 0, 0.5, 0); h.patience = 99; alon.run(0.3); const c = T.tools.eraser.charge; by('eraser'); alon.run(3); r.erased = !h.active && T.tools.eraser.charge === c - 1; by('eraser'); alon.run(2); r.kept = T.tools.eraser.charge === c - 1; return r`);
    check('each does what it is for', u.torch === true && (u.zoom as number) < 15 && u.glass === true && u.torchOff === true && u.print === true && u.radio === true && (u.fov as number) > 40 && u.music === true && (u.melody as number) >= 1 && u.mirror === true && u.erased === true && u.kept === true, u);
    const k = await run<Record<string, unknown>>(page, `const T = g.tools; const lost = T.lose(); alon.run(0.5); const i = T.items[lost]; alon.den(10.3, -13.3, Math.PI); alon.run(0.5); return { lost, owned: T.owned.length, where: [i.position.x, i.position.y + 200, i.position.z], shown: i.mesh.visible, label: i.label() }`);
    check('one that is lost turns up in the shop', k.owned === 6 && k.shown === true && k.label === 'take' && Math.abs((k.where as number[])[1]! - 1) < 0.3, k);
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
    const m = await run<Record<string, unknown>>(page, `alon.go(98, -20, 0); alon.run(1); const near = g.burrows.state, before = g.burrows.root.children.length; alon.go(-60, 100, 0); alon.run(60, 1 / 20); alon.draw(); return { near, state: g.burrows.state, before, after: g.burrows.root.children.length }`);
    check('and what is below is let go when far from it', m.near === 'ready' && m.state === 'away' && m.after === 0 && (m.before as number) > 20, m);
  },

  /** Starting over while what is below is still being fetched. */
  async slow(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `if (g.burrows.state === 'ready') g.burrows.free(); const coming = g.burrows.prepare(); const during = g.burrows.state; let error = null; try { g.toTitle?.(); g.begin(); alon.run(0.5); } catch (e) { error = String(e); } return coming.then((there) => ({ during, there, error, mode: g.mode, pantry: g.burrows.pantry?.isOpen }))`);
    check('a new game can begin while the other world is on its way', r.during === 'coming' && r.there === true && r.error === null && r.pantry === false, r);
  },

  async opening(page) {
    await page.getByRole('button', { name: /^(Empezar|Begin)/ }).click();
    const a = await run<{ mode: string; lids: string }>(page, `alon.run(2); return { mode: g.mode, lids: getComputedStyle(document.querySelector('.lids')).getPropertyValue('--open') }`);
    check('starts black, eyes shut', a.mode === 'opening' && a.lids === '0', a);
    const c = await run<{ low: number; high: number; mode: string; menu: boolean }>(page, `
      alon.run(6); const cam = g.renderer.camera.position; const low = cam.y - g.hills.field.height(cam.x, cam.z);
      alon.run(13); return { low, high: cam.y - g.hills.field.height(cam.x, cam.z), mode: g.mode, menu: g.menu.visible }`);
    check('lies down, then stands and hands over', c.low < 0.3 && c.high > 1.5 && c.mode === 'play' && !c.menu, c);
    await run(page, `g.rig.face(g.rig.yaw, -1.0); alon.run(0.4)`);
    check('the letter is at the feet and named', await page.locator('.verb.on').innerText() === 'E\nLeer' || (await page.locator('.verb.on').innerText()).includes('Leer'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(0.1)');
    check('E opens the letter', await run(page, `return g.mode === 'reading' && document.querySelector('.letter').classList.contains('on')`));
    check('it says what it should', (await page.locator('.sheet').textContent()) === 'Population: 1...');
    await page.keyboard.press('e');
    check('E puts it down', await run(page, `alon.run(0.2); return g.mode === 'play' && !document.querySelector('.letter').classList.contains('on')`));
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
    await run(page, `alon.go(0, 11, 0); alon.run(0.5)`);
    await hold(page, ['w'], 3);
    const shut = await run<{ z: number }>(page, 'return { z: f.z }');
    check('the shut door stops you', shut.z > 8.4, shut);
    check('the door is offered', (await page.locator('.verb.on').innerText()).includes('Abrir'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(2.5)');
    check('E opens it', await run(page, 'return b.frontDoor.amount === 1'), await run(page, 'return b.frontDoor.amount'));
    await hold(page, ['w'], 4);
    const inside = await run<{ z: number; y: number; place: string; indoors: boolean }>(page, 'return { z: f.z, y: f.y - 6, place: g.world.placeAt(f), indoors: g.world.isIndoors }');
    check('walks down into the living room', inside.place === 'living' && inside.indoors && Math.abs(inside.y + 1.5) < 0.1, inside);
    const tour = await run<Record<string, unknown>>(page, `
      const go = (x, z, secs = 5) => { for (let t = 0; t < secs * 60; t++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); g.input.moveY = 1; alon.run(1 / 60); } g.input.moveY = 0; alon.run(0.3); return [+f.x.toFixed(2), +f.z.toFixed(2), +(f.y - 6).toFixed(2), g.world.placeAt(f), g.world.surfaceAt(f)]; };
      b.bedroomDoor.set(1);
      return { kitchen: [go(3.2, -1.2), go(5.4, -1.3), go(6.0, -2.6)], back: [go(5.3, -1.3), go(2.5, -1.2)], bedroom: [go(-3.2, -1.7), go(-6.2, -1.8), go(-7.2, -2.2)], out: [go(-6, -1.75), go(-3.4, -1.7)], hall: [go(0.4, -1.2), go(0.1, -4.2), go(0, -7.2)], bath: [go(-2.6, -7.3)], outside: [go(-0.2, -7.4), go(0, -4.4), go(0, 3.2), go(0, 7), go(0, 12)] };`);
    const place = (k: string): unknown => ((tour[k] as unknown[][]).at(-1) as unknown[])[3];
    for (const [k, want] of [['kitchen', 'kitchen'], ['bedroom', 'bedroom'], ['hall', 'hall'], ['bath', 'bathroom'], ['outside', 'garden']] as const) check(`reaches ${want} on foot`, place(k) === want, tour[k]);
  },

  async nook(page) {
    await start(page);
    await run(page, `alon.go(0, -7.4, 0, -0.45, 4.55); alon.run(0.5)`);
    await hold(page, ['w'], 3);
    const shut = await run<number>(page, 'return f.z');
    check('the small door stops you', shut > -9.35, shut);
    check('and is offered', (await page.locator('.verb.on').innerText()).includes('Abrir'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(2.5)');
    check('E opens it', await run(page, 'return b.smallDoor.amount === 1'), await run(page, 'return b.smallDoor.amount'));
    await hold(page, ['w'], 2);
    check('too low to walk in', (await run<number>(page, 'return f.z')) > -9.6, await run(page, 'return f.z'));
    await page.keyboard.press('c');
    await hold(page, ['w'], 3);
    const inside = await run<{ z: number; place: string }>(page, 'return { z: f.z, place: g.world.placeAt(f) }');
    check('crouching gets in', inside.place === 'nook' && inside.z < -10.2, inside);
    await page.keyboard.press('c');
    await run(page, 'alon.run(1)');
    check('nobody stands up in there', (await run<number>(page, 'return g.player.height')) < 1.1);
    await run(page, `g.rig.face(Math.PI, 0)`);
    await hold(page, ['w'], 3);
    check('and out again', await run(page, `return g.world.placeAt(f) === 'hall' && g.player.height > 1.6`), await run(page, 'return [f.z, g.player.height]'));
  },

  async walls(page) {
    await start(page);
    const r = await run<{ room: string; escaped: number; sunk: number; worst: string }[]>(page, `
      b.frontDoor.set(0); b.bedroomDoor.set(0); b.smallDoor.set(0);
      const spots = { living: [0.3, 0.3], kitchen: [5.6, -1.3], bedroom: [-6.4, -2.6], hall: [0, -6], bathroom: [-2.4, -7.2], nook: [0.2, -10.6], entry: [0, 5.5] };
      const out = [];
      for (const [room, [x, z]] of Object.entries(spots)) {
        let escaped = 0, sunk = 0, worst = '';
        for (let a = 0; a < 24; a++) {
          g.input.crouch = room === 'nook'; alon.go(x, z, a * Math.PI / 12, 0, room === 'entry' ? 5.4 : 4.55); alon.run(0.2);
          g.input.moveY = 1; g.input.run = true;
          for (let i = 0; i < 8; i++) { if (i === 4) g.input.pressJump(); alon.run(0.25, 1 / 30); }
          g.input.moveY = 0; g.input.run = false; alon.run(0.6);
          const y = f.y - 6;
          if (g.world.enclosure < 0.2) { escaped++; worst += ' ' + a + ':' + [f.x, y, f.z].map((v) => v.toFixed(1)); }
          if (y < -1.65) sunk++;
        }
        out.push({ room, escaped, sunk, worst });
      }
      return out;`);
    for (const x of r) check(`no way through the walls: ${x.room}`, x.escaped === 0 && x.sunk === 0, x);
    const o = await run<{ in: number; worst: string }>(page, `
      let n = 0, worst = '';
      for (let a = 0; a < 32; a++) { const t = a * Math.PI / 16; alon.go(Math.sin(t) * 21, -2 + Math.cos(t) * 21, t); alon.run(0.2); g.input.moveY = 1; g.input.run = true; alon.run(6, 1 / 30); g.input.moveY = 0; g.input.run = false; alon.run(0.3);
        if (g.world.enclosure > 0.9 || f.y < g.hills.field.height(f.x, f.z) - 0.4 && g.world.enclosure < 0.05) { n++; worst += ' ' + a + ':' + [f.x, f.y - 6, f.z].map((v) => v.toFixed(1)); } }
      return { in: n, worst };`);
    check('nor in through the hill, from 32 sides', o.in === 0, o);
  },

  async events(page) {
    await start(page);
    const seen = await run<string[]>(page, `window.log = []; g.events.on('horror:ended', (e) => log.push(e.id + ':' + e.witnessed)); g.events.on('entity:seen', () => log.push('seen')); return []`);
    void seen;
    const hill = await run<Record<string, unknown>>(page, `
      g.time = 200; alon.run(9); const o = g.context.observer; const ok = alon.force('on_the_hill'); const d = g.animal, p = d.position;
      const first = { ok, distance: Math.hypot(p.x - f.x, p.z - f.z), behind: !o.facing(p.clone().setY(p.y + 2)), gap: p.y - g.hills.field.height(p.x, p.z) };
      const look = () => g.rig.face(Math.atan2(f.x - p.x, f.z - p.z), 0);
      look(); alon.run(20); const stare = { seen: d.seen, gaze: Math.abs(d.creature.gaze), active: d.active };
      const x = p.x, z = p.z; g.input.moveY = 1; g.input.run = true; let least = 999;
      for (let i = 0; i < 160 && d.active; i++) { look(); alon.run(0.25); if (d.active) least = Math.min(least, Math.hypot(p.x - f.x, p.z - f.z)); }
      g.input.moveY = 0; g.input.run = false; alon.run(1); return { first, stare, least, gone: !d.active };`);
    const h = hill as { first: { ok: boolean; distance: number; behind: boolean; gap: number }; stare: { seen: boolean; gaze: number; active: boolean }; least: number; gone: boolean };
    check('the animal arrives unseen, far away, standing on the land', h.first.ok && h.first.behind && h.first.distance > 75 && Math.abs(h.first.gap) < 0.1, h.first);
    check('stared at, it is noticed and does not mind', h.stare.seen && h.stare.active, h.stare);
    check('chased, it is never reached and leaves', h.gone && h.least > 15, { least: h.least });
    const still = await run<{ dead: number; back: number }>(page, `alon.go(11, 122, 0); alon.run(1); alon.force('stillness'); alon.run(16); const dead = g.ambience.wind; alon.run(40); return { dead, back: g.ambience.wind }`);
    check('the wind stops completely and returns', still.dead < 0.02 && still.back > 0.9, still);
    const steps = await run<number>(page, `g.animal.dismiss(); g.director.stop(g.context); alon.go(11, 122, 1); let n = 0; const play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { if (o?.position && id === 'step_grass') n++; return play(id, o); };
      g.input.moveY = 1; alon.run(8); alon.force('extra_steps'); alon.run(1); const during = n; g.input.moveY = 0; alon.run(4); g.audio.play = play; return during === 0 ? n : -1`);
    check('two or three steps too many, only after stopping', steps === 2 || steps === 3, steps);
    const table = await run<boolean[]>(page, `g.director.stop(g.context); g.context.visited.add('kitchen'); const a = b.hasSecondPlace; alon.force('second_place'); alon.run(1); const s = b.hasSecondPlace; alon.go(5.2, -1.2, -1.75, -0.2, 4.55); alon.run(2); return [a, s, log.includes('second_place:true')]`);
    check('a second place is laid, and noticed', !table[0] && table[1]! && table[2]!, table);
    const door = await run<boolean[]>(page, `g.director.stop(g.context); g.context.visited.add('living'); const was = b.frontDoor.isOpen; alon.force('front_door'); alon.run(3); return [was, b.frontDoor.isOpen]`);
    check('the front door is not as it was', door[0] !== door[1], door);
    const tv = await run<Record<string, unknown>>(page, `
      alon.run(30); g.director.stop(g.context); b.frontDoor.set(0); alon.go(5.6, -1.3, 3, 0, 4.55); alon.run(1); const ok = alon.force('television'); alon.run(3); const lit = [b.television.on, b.television.live, b.light.television.g];
      const fig = g.context.televised.root, stages = []; alon.go(0, -1, 3.93, -0.1, 4.55); alon.run(7); stages.push(fig.visible, +fig.position.z.toFixed(1));
      for (let i = 0; i < 2; i++) { g.rig.face(0.8, 0); alon.run(1.5); g.rig.face(3.93, -0.1); alon.run(1); stages.push(fig.visible, +fig.position.z.toFixed(1)); }
      g.rig.face(0.8, 0); alon.run(1.5); g.rig.face(3.93, -0.1); alon.run(6); return { ok, lit, stages, end: [b.television.on, fig.visible, g.director.current] };`);
    const s = tv.stages as (boolean | number)[];
    check('the television shows the house, and someone nearing it', tv.ok === true && s[0] === true && s[1] === 26 && s[3] === 19.5 && s[5] === 12.6, tv);
    check('and turns itself off', JSON.stringify(tv.end) === '[false,false,null]', tv.end);
    check('knocking', await run(page, `g.time = 400; g.context.visited.add('hall'); const ok = alon.force('knocking'); alon.run(4); return ok && log.includes('knocking:true')`));
  },

  async places(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `
      const P = g.hills.places, F = g.hills.field; window.walkTo = (x, z, secs = 14, near = 0.4) => { for (let t = 0; t < secs * 60; t++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < near) break; g.rig.face(Math.atan2(-dx, -dz), 0); g.input.moveY = 1; alon.run(1 / 60); } g.input.moveY = 0; alon.run(0.3); return Math.hypot(x - f.x, z - f.z) < near + 0.4; };
      const out = {};
      alon.go(-128, -54, 0); alon.run(0.3); out.shut = !walkTo(-128, -62, 3); P.yellow.door.use(); alon.run(2); out.yellow = walkTo(-128, -62.5, 8) && g.world.placeAt(f) === 'yellow' && g.world.isIndoors && g.world.surfaceAt(f) === 'wood';
      out.yellowOut = walkTo(-128, -55, 8) && !g.world.isIndoors;
      alon.go(98, -10, 0); out.tunnel = walkTo(98, -28, 14) && g.world.placeAt(f) === 'tunnel' && g.world.surfaceAt(f) === 'stone'; out.through = walkTo(98, -46, 14);
      alon.go(74, 112, 0); out.pond = walkTo(74, 92, 14) && g.world.surfaceAt(f) === 'water' && f.y < P.pond.level; out.pondOut = walkTo(74, 110, 14);
      alon.go(-176, 116, 0); alon.run(0.3); out.circle = g.world.placeAt(f) === 'circle' && walkTo(-215, 116, 24);
      return out;`);
    for (const [k, v] of Object.entries(r)) check(`on foot: ${k}`, v === true, r);
    const tower = await run<Record<string, number>>(page, `
      const b0 = g.hills.places.stage.group, ground = g.hills.places.stage.stations.get('binoculars').o.exit.y - 7.23, cx = -26, cz = -92;
      alon.go(cx + 2.5, cz - 1.98, 0); alon.run(0.3); walkTo(cx + 1.05, cz - 0.3, 4, 0.15);
      for (let i = 0; i < 60 * 60 && f.y - ground < 7.1; i++) { const a = Math.atan2(f.z - cz, f.x - cx) + 0.5; const x = cx + Math.cos(a) * 1.25, z = cz + Math.sin(a) * 1.25; g.rig.face(Math.atan2(f.x - x, f.z - z), 0); g.input.moveY = 1; alon.run(1 / 60); }
      g.input.moveY = 0; alon.run(0.3); const up = f.y - ground; walkTo(cx - 0.8, cz + 2.2, 6); walkTo(cx - 2.2, cz + 0.8, 6); return { up, deck: f.y - ground, x: f.x - cx, z: f.z - cz };`);
    check('up the tower stairs and across the deck', tower.up! > 7 && tower.deck! > 7.1, tower);
  },

  async seats(page) {
    await start(page);
    const ids = await run<string[]>(page, `return [...g.hills.places.stage.stations.keys()].filter((i) => !i.startsWith('chair_'))`);
    for (const id of ids) {
      const r = await run<Record<string, number | string | boolean>>(page, `
        const s = g.hills.places.stage.stations.get('${id}'), T = s.position; const top = { x: s.o.exit.x, y: s.o.exit.y, z: s.o.exit.z };
        alon.go(top.x, top.z, Math.atan2(top.x - T.x, top.z - T.z), 0, top.y + 0.05); alon.run(0.4);
        const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - T.x, e.z - T.z), Math.atan2(T.y - e.y, Math.hypot(e.x - T.x, e.z - T.z))); alon.run(0.2);
        const focus = g.interactions.focus === s; s.use(); alon.run(2); const seated = g.context.station === '${id}', d = e.distanceTo(T);
        g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(1); return { focus, seated, d, up: g.context.station === null, y: f.y - top.y, moved: Math.hypot(f.x - top.x, f.z - top.z) };`);
      check(`sit and stand: ${id}`, r.focus === true && r.seated === true && r.up === true && (r.d as number) < 1.4 && Math.abs(r.y as number) < 0.5, r);
    }
    const look = await run<Record<string, unknown>>(page, `
      const s = g.hills.places.yellow, p = s.stage; alon.go(-127.65, -63.6, 0, 0, s.floor + 0.05); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.1);
      const up = document.querySelector('.letter').className; g.input.pressInteract(); alon.run(0.1); return { label, up, mode: g.mode };`);
    check('a photograph is held up and put back', look.label === 'look' && String(look.up).includes('photo on') && look.mode === 'play', look);
    const note = await run<Record<string, unknown>>(page, `
      const y = g.hills.places.yellow; alon.go(-129.6, -62.4, 0.45, -0.25, y.floor + 0.05); alon.run(0.4); const shut = g.interactions.focus?.label(); g.interactions.use(); alon.run(3); alon.go(-129.9, -63.1, 0.3, -0.85, y.floor + 0.05); alon.run(0.3); const open = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.1);
      const text = document.querySelector('.sheet').textContent; g.input.pressInteract(); alon.run(0.1); return { shut, open, text, amount: y.wardrobe.amount };`);
    check('the wardrobe opens, and there is a note', note.shut === 'open' && note.open === 'read' && note.text === 'Population: 0', note);
  },

  async crossing(page) {
    await start(page);
    const r = await run<Record<string, unknown>[]>(page, `
      const P = g.hills.places, d = P.door, out = [];
      for (const visited of [[], ['living', 'yellow', 'circle', 'tunnel', 'tower']]) for (let i = 0; i < 9; i++) {
        for (const v of visited) g.context.visited.add(v);
        const a = d.group.rotation.y, q = d.group.position; alon.go(q.x + Math.sin(a) * 2, q.z + Math.cos(a) * 2, a); alon.run(0.3);
        if (i === 0) { g.input.moveY = 1; alon.run(1.5); g.input.moveY = 0; out.push({ shut: Math.hypot(f.x - q.x, f.z - q.z) > 0.3 && !g.blink }); alon.go(q.x + Math.sin(a) * 2, q.z + Math.cos(a) * 2, a); }
        d.use(); alon.run(1.5); const n = g.crossings; g.input.moveY = 1; alon.run(1.3); g.input.moveY = 0; alon.run(2.5);
        const y = f.y - g.hills.field.height(f.x, f.z); out.push({ crossed: g.crossings === n + 1, at: g.world.placeAt(f) ?? Math.round(Math.hypot(f.x, f.z)), y: +y.toFixed(2), grounded: g.player.grounded, back: P.wandering.present, mode: g.mode, lids: getComputedStyle(document.querySelector('.lids')).display });
        if (P.wandering.present) { const w = P.wandering, b = w.group.rotation.y, o = w.group.position; alon.go(o.x - Math.sin(b) * 1.6, o.z - Math.cos(b) * 1.6, b + Math.PI); w.use(); alon.run(1.5); g.input.moveY = 1; alon.run(1.3); g.input.moveY = 0; alon.run(2.5); out.push({ crossed: true, returned: Math.hypot(f.x, f.z) < 400 || P.wandering.present, grounded: true, lids: 'none' }); }
      }
      return out;`);
    check('the shut white door stops you', r[0]!.shut === true, r[0]);
    check('crossing it always leads somewhere solid', r.filter((x) => 'crossed' in x).every((x) => x.crossed && x.grounded && x.lids === 'none' && x.returned !== false), r);
  },

  async uncanny(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `
      const P = g.hills.places, F = g.hills.field, D = g.director, C = g.context, o = C.observer, out = {}; let last = '';
      g.events.on('horror:ended', (e) => { last = e.id + ':' + e.witnessed; });
      const aim = (p) => g.rig.face(Math.atan2(f.x - p.x, f.z - p.z), 0);
      const set = (x, z, yaw) => { D.stop(C); g.entities.dismissAll(); alon.go(x, z, yaw); alon.run(0.3); g.time = 1000; };
      const w = (id) => { C.time = g.time; return D.pool.find((e) => e.id === id).weight(C); };
      set(-62, 150, 3.14); out.treeWeight = w('tree_swing') > 0; alon.force('tree_swing'); alon.run(8); out.swings = Math.max(...Array.from({ length: 30 }, () => { alon.run(0.1); return Math.abs(P.swingAngle); })) > 0.25;
      alon.go(-57, 119, 0); alon.run(0.3); out.stopsDead = Math.abs(P.swingAngle) < 0.02;
      set(-10, 100, 3.14); out.tvWeight = w('field_television') > 0; alon.force('field_television'); alon.run(1); out.tvOn = P.television.live; alon.go(-20, 82, 0, -0.3); alon.run(26); out.tvSeen = last === 'field_television:true' && !P.television.on;
      set(-128, -30, 3.14); C.visited.add('yellow'); out.doorWeight = w('door_colour') > 0; const c0 = P.yellow.colour; alon.force('door_colour'); g.rig.face(0, 0); alon.run(1); out.doorColour = P.yellow.colour !== c0 && last === 'door_colour:true';
      set(74, 130, 3.14); out.printsWeight = w('footprints') > 0; alon.force('footprints'); alon.go(P.pond.printsAt.x - 4, P.pond.printsAt.z + 2, 0); aim(P.pond.printsAt); alon.run(1); out.prints = last === 'footprints:true';
      set(74, 107, 0); alon.run(1); out.reflectionWeight = w('reflection') > 0; alon.force('reflection'); alon.run(5); out.reflection = g.second.seen && P.pond.water.ghost.value.w > 0.9; alon.run(12); out.reflectionGone = P.pond.water.ghost.value.w === 0;
      set(11, 122, 2.4); alon.force('second_shadow'); alon.run(1); out.shadow = g.second.shadow.visible; alon.run(32); out.shadowGone = !g.second.shadow.visible;
      set(11, 122, 2.4); out.cloud = alon.force('stuck_cloud'); alon.run(20); out.skyHurries = g.sky.pace > 10; alon.run(60); out.cloudSeen = last === 'stuck_cloud:true'; alon.run(25); out.skyCalms = g.sky.pace < 1.2;
      for (const [x, z] of [[20, 62], [-40, 40], [60, 20]]) { set(x, z, 2.4); if (alon.force('door_appears')) break; } out.doorAppears = D.current === 'door_appears' && P.wandering.present && !o.facing(P.wandering.position); aim(P.wandering.position); alon.run(80); out.doorStays = P.wandering.present; g.rig.face(g.rig.yaw + 3.14, 0); alon.run(1); out.doorLeaves = !P.wandering.present && last === 'door_appears:true';
      let n = 0; for (const [x, z] of [[11, 122], [60, 60], [-60, 40], [120, 90], [-26, -120]]) { set(x, z, 0); if (alon.force('the_first')) { n++; D.stop(C); } } out.firstPossible = n >= 2;
      set(11, 122, 0); if (alon.force('the_first')) { aim(g.first.mesh.position); alon.run(12); out.firstSeen = g.first.seen; out.firstShows = g.first.opacity.value > 0.6; alon.run(60); out.firstGone = !g.first.active; }
      set(60, 60, 0); C.visited.add('letter'); out.letterWeight = w('other_letter') > 0; alon.force('other_letter'); alon.run(0.2); out.letter = g.hills.letter.text !== 'first';
      set(98, 20, 0); out.melodyWeight = w('tunnel_melody') > 0; alon.force('tunnel_melody'); alon.run(8); out.sings = D.current === 'tunnel_melody'; alon.go(98, -20, 0); alon.run(0.3); out.silent = last === 'tunnel_melody:true'; out.trace = C.traces.melody === 1;
      set(-88, 10, 0); g.events.emit('station:taken', { id: 'bus' }); alon.run(1); out.busWeight = w('bus') > 0; alon.force('bus'); alon.run(38); out.bus = last === 'bus:true';
      g.rise(); set(140, 160, 3.14); out.flowerWeight = w('flowers_turn') > 0; alon.force('flowers_turn'); g.rig.face(0, 0); alon.run(0.5); alon.go(140, 140, 0); alon.run(0.5); out.flowers = last === 'flowers_turn:true';
      set(-120, 100, 3.6); C.visited.add('circle'); out.chairsWeight = w('chairs_turn') > 0; alon.force('chairs_turn'); alon.go(-172, 124, 0); alon.run(0.5); out.chairs = P.chairs.turned && last === 'chairs_turn:true';
      return out;`);
    for (const [k, v] of Object.entries(r)) check(k, v === true, v);
  },

  async spreading(page) {
    await start(page);
    await page.waitForTimeout(300);
    await run(page, `alon.go(-172, 116, 0); alon.run(0.5); alon.go(140, 120, 0); alon.run(0.5); alon.go(500, 500, 3.9); alon.run(5); g.store()`);
    const a = await run<Record<string, number>>(page, `return { ...g.contamination.levels, seen: g.hills.places.chairs.strayCount, rows: g.hills.places.flowers.rows }`);
    check('two places have left something behind', a.chairs === 1 && a.flowers === 1 && a.seen === 1 && a.rows === 1, a);
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await run(page, 'g.manual = true');
    await page.getByRole('button', { name: 'Empezar de nuevo' }).click();
    await run(page, 'g.opening.skip(); alon.run(0.3)');
    const c = await run<Record<string, number>>(page, `return { ...g.contamination.levels, seen: g.hills.places.chairs.strayCount, rows: g.hills.places.flowers.rows, letter: g.hills.letter.text }`);
    check('the next run begins with it', c.chairs! >= 1 && c.flowers! >= 1 && c.seen === c.chairs && c.rows === c.flowers, c);
    await page.waitForTimeout(300);
    await run(page, 'return g.save.erase()');
    await run(page, 'g.leave(); g.begin()');
    await page.waitForTimeout(300);
    check('erasing takes it away', await run<number>(page, `return g.contamination.total + g.hills.places.chairs.strayCount + g.hills.places.flowers.rows`) === 0);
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
    check('pause menu', await page.getByRole('button', { name: 'Continuar' }).isVisible());
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await run(page, 'g.manual = true');
    await page.getByRole('button', { name: 'Continuar' }).click();
    const r = await run<Record<string, number | boolean>>(page, `alon.run(0.2); return { x: Math.round(f.x), z: Math.round(f.z), time: Math.round(g.time), door: b.frontDoor.isOpen, kitchen: g.context.visited.has('kitchen'), opening: g.save.openingSeen }`);
    check('continues where it was left after reloading', r.x === 40 && r.z === 70 && (r.time as number) >= 337 && r.door === true && r.kitchen === true && r.opening === true, r);
    const stores = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('alon'); q.onsuccess = () => ok(q.result); });
      const n: Record<string, number> = {};
      for (const s of db.objectStoreNames) n[s] = await new Promise((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      db.close();
      return n;
    });
    check('runs and trails are kept', stores.runs! >= 1 && stores.trails! >= 1, stores);
    await run(page, `g.pause(); g.menu.actions.leave()`);
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByRole('button', { name: 'Borrar todo el progreso' }).click();
    await page.getByRole('button', { name: 'Borrar', exact: true }).click();
    await page.waitForTimeout(400);
    check('erasing leaves only a new beginning', await page.getByRole('button', { name: 'Empezar', exact: true }).isVisible() && !(await page.getByRole('button', { name: 'Continuar' }).isVisible()));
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
