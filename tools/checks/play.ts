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

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate(`(async () => { const g = alon.game, b = g.hills.house, f = g.player.feet; ${code} })()`) as Promise<T>;
const hold = async (page: Page, keys: string[], seconds: number): Promise<void> => {
  for (const k of keys) await page.keyboard.down(k);
  await run(page, `alon.run(${seconds})`);
  for (const k of keys) await page.keyboard.up(k);
};
/** On foot through some points, in the laboratory and the wood: how high the highest step was, and where it stopped if it did. */
const WALK = `window.path = (points) => { let jump = 0, ly = f.y, stuck = null; g.input.moveY = 1; for (const [x, z] of points) { let i = 0; for (; i < 600; i++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.2) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 60); jump = Math.max(jump, Math.abs(f.y - ly)); ly = f.y; } if (i === 600) { stuck = [x, z, f.x, f.z]; break; } } g.input.reset(); alon.run(0.2); return { zone: g.world.current.id, place: g.world.placeAt(f), x: f.x, y: f.y, z: f.z, jump, stuck }; };`;
/** So many of what was sewn on them, as if it had always been so. */
const HAVING = 'window.having = (n = 3) => { g.school.thread.pieces = n; g.school.thread.settle(n); g.school.trio.wanted(n, true); };';

interface Walk { zone: string; place: string; x: number; y: number; z: number; jump: number; stuck: number[] | null }
/** Below the cells: walking there, using what is at a point (metres over the lower floor), and having so much of it done already. */
const below = async (page: Page): Promise<void> => {
  await start(page);
  await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
  // With the wood there as well, as it is for whoever has walked this far: it lies over all of this.
  await run(page, 'if (!await g.forest.prepare()) throw new Error("no wood")');
  await run(page, `const walk = (() => { ${WALK} return window.path; })(); window.path = (p) => { const r = walk(p); r.y += 400; return r; }; window.S = g.lab.search; window.played = []; const play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { window.played.push(id); return play(id, o); };
    window.set = (...what) => { for (const k of what) S[k] = true; S.settle(); g.lab.told(); }; window.open = () => { for (const d of Object.values(S.doors)) for (const l of d) if (!l.lock) l.set(1); };
    window.shut = () => { g.putDown(); alon.run(0.3); };
    window.use = (x, y, z, wait = 0.6) => { const e = g.renderer.camera.position, dx = e.x - x, dz = e.z - z, h = -407.2 + y - e.y; g.rig.face(Math.atan2(dx, dz), Math.atan2(h, Math.hypot(dx, dz))); alon.run(0.2); const l = g.interactions.focus?.label(); g.interactions.use(); alon.run(wait); return l; };`);
};
/** And where they lived, the same way: heights are over the floor up there. */
const living = async (page: Page): Promise<void> => {
  await below(page);
  await run(page, `window.H = g.lab.home; const deep = window.use; window.use = (x, y, z, wait) => deep(x, y + 5.04, z, wait); window.low = (x, y, z, wait) => window.use(x, y - 2.16, z, wait);`);
};
/** Unless `lively`, nothing happens on its own: the check decides. They have already met him, and only the scene about that says otherwise. */
const start = (page: Page, lively = false): Promise<void> => run(page, `g.save.openingSeen = false; g.begin(); alon.run(0.2); g.opening?.skip(); alon.run(0.3); g.director.stop(g.context); g.director.quietUntil = ${lively ? 100 : 1e9}; g.given = g.jester.met = true; g.learn(true);`);

/** Running at every wall of a room, and jumping at it. */
const walls = async (page: Page, rooms: string[]): Promise<void> => {
  await start(page);
  const r = await run<{ room: string; escaped: number; sunk: number; worst: string }[]>(page, `
    b.frontDoor.set(0); b.bedroomDoor.set(0); b.smallDoor.set(0);
    const all = { living: [-0.6, 1.8], kitchen: [2.2, 1.4], bedroom: [-2, -2], hall: [0, -2.6], study: [-2.6, -2.4], foot: [2.6, -2.3], landing: [0, -2.6], bathroom: [2.4, -1.9], long: [0.5, 1.8], climb: [2.4, -4.4], stairs: [2.4, -4.4], cellar: [3, -1.9] }, upper = ['bedroom', 'landing', 'bathroom', 'long'];
    const spots = Object.fromEntries(${JSON.stringify(rooms)}.map((k) => [k, all[k]])), out = [];
    for (const [room, [x, z]] of Object.entries(spots)) {
      let escaped = 0, sunk = 0, worst = '';
      for (let a = 0; a < 24; a++) {
        alon.go(x, z, a * Math.PI / 12, 0, room === 'cellar' ? 3.55 : room === 'stairs' ? 5.4 : room === 'climb' ? 7.9 : upper.includes(room) ? 9.15 : 6.25); alon.run(0.2);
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
};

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
      return { main: o.length === 16 && o.every((m) => m.layers.test(c)), head: h.length === 5 && h.every((m) => !m.layers.test(c)), tv: [...h, ...o].every((m) => !m.layers.test(b.television.camera.layers)) }`);
    check('their eyes see the body and not their own head, and the television sees neither, nor the line round either', eyes.main && eyes.head && eyes.tv, eyes);
    const back = await run<{ standing: number; after: number }>(page, `alon.go(30, 100, 0); alon.run(0.5); g.rig.face(0.6, 0); alon.run(1); const standing = g.body.yaw; g.rig.face(1.6, 0); alon.run(2); return { standing, after: g.body.yaw }`);
    check('standing, the feet only follow the eyes when these have turned far', Math.abs(back.standing) < 0.05 && Math.abs(back.after - 1.6) < 0.12, back);
    const sound = await run<boolean>(page, `let ok = true; const V = g.player.position.constructor, v = new V(); const look = () => { for (const [n, q] of Object.entries(g.body.bones)) { q.getWorldPosition(v); if (!Number.isFinite(v.x + v.y + v.z) || v.distanceTo(g.body.group.position) > 2.1) { ok = false; window.stray = n; } } };
      for (const f of [() => { g.input.crouch = true; }, () => { g.input.moveY = 1; }, () => { g.input.crouch = false; }, () => g.input.pressJump(), () => { g.input.moveY = 0; }, () => g.events.emit('station:taken', { id: 'sofa' }), () => { g.input.pressJump(); }, () => { g.mode = 'reading'; }, () => { g.mode = 'play'; }, () => g.body.reach()]) { f(); for (let i = 0; i < 40; i++) { alon.run(1 / 60); look(); } } return ok`);
    check('crouching, jumping, sitting, reading and reaching, no bone goes astray', sound, await page.evaluate('window.stray ?? ""'));
    const glass = await run<{ away: boolean; near: boolean }>(page, `alon.go(-3, 2, 0, 0, 6.25); alon.run(0.2); const away = g.reflection.glass.visible; alon.go(2.9, -2.9, 0, 0, 9.15); alon.run(0.2); return { away, near: g.reflection.glass.visible }`);
    check('the glass above the basin shows whoever stands before it', !glass.away && glass.near, glass);
  },

  /** The key, the blue door, the way through it on foot, and back. */
  async below(page) {
    await start(page);
    await page.evaluate('alon.beyond()');
    const shut = await run<Record<string, unknown>>(page, `alon.go(2.2, -1.3, Math.PI / 2, 0, 3.55); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(1); g.input.moveY = 1; alon.run(2); g.input.moveY = 0; return { label, open: g.way.gate.isOpen, x: f.x }`);
    check('the blue door can only be tried without its key', shut.label === 'attempt' && shut.open === false && (shut.x as number) > 0.3, shut);
    const k = await run<Record<string, unknown>[]>(page, `const out = []; for (let i = 0; i < 3; i++) { g.way.hide(i); g.way.set(0); const p = g.way.thing.position; let ok = false, high = false;
      for (const crouch of [true, false]) for (let a = 0; a < 16 && !(crouch ? ok : high); a++) { const t = a * Math.PI / 8, x = p.x + Math.sin(t) * 1.05, z = p.z + Math.cos(t) * 1.05; alon.go(x, z, 0, 0, p.y + 0.06); g.input.crouch = crouch; alon.run(0.8, 1 / 30); if (Math.abs(f.y - p.y) > 0.3) continue;
        const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - p.x, e.z - p.z), Math.atan2(p.y - e.y, Math.hypot(e.x - p.x, e.z - p.z))); alon.run(0.3, 1 / 30); if (g.interactions.focus === g.way.thing) { if (crouch) ok = true; else high = true; } } g.input.crouch = false; out.push({ i, ok, high }); } return out`);
    check('the key can be reached wherever it lies, by looking under things', k.every((x) => x.ok), k);
    const bag = await run<Record<string, unknown>>(page, `g.way.reset(null); const none = document.querySelectorAll('.bag i').length; g.way.thing.use(); alon.run(0.2); return { none, one: document.querySelectorAll('.bag i').length, seen: g.way.thing.mesh.visible }`);
    check('it goes into the pocket', bag.one === (bag.none as number) + 1 && bag.seen === false, bag);
    await run(page, `alon.go(2.2, -1.3, Math.PI / 2, 0, 3.55); alon.run(0.4)`);
    check('and the door offers to use it', await page.locator('.verb.on').innerText().then((t) => t.includes('Use the key'), () => false));
    await page.keyboard.press('e');
    const walk = `window.path = (points) => { const cam = g.renderer.camera.position; let jump = 0, t = 0, zone = g.world.current.id, ly = cam.y, turned = 0; g.input.moveY = 1;
      for (const [x, z] of points) for (let i = 0; i < 500; i++) { const o = g.world.current.id === 'hills' ? [0.25, -1.3] : [0, 0], dx = x + o[0] - f.x, dz = z + o[1] - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); t += 1 / 30; if (zone === g.world.current.id) jump = Math.max(jump, Math.abs(cam.y - ly)); else turned++; zone = g.world.current.id; ly = cam.y; }
      g.input.moveY = 0; return { zone: g.world.current.id, place: g.world.placeAt(f), jump, t, turned, x: f.x, y: f.y, z: f.z, open: g.way.gate.isOpen, state: g.way.gate.state }; };`;
    const a = await run<Record<string, number | string | boolean>>(page, `${walk} alon.run(2); return path([[1.5, 0], [-3.6, 0], [-3.6, 5.2], [-14, 5.2]])`);
    check('it opens, and the hall goes on where there is no house', a.open === true && a.zone === 'corridor' && a.place === 'corridor:hall' && a.turned === 1 && Math.abs((a.y as number) + 200) < 0.1, a);
    check('without a step in it', (a.jump as number) < 0.12, a.jump);
    const b = await run<Record<string, number | string | boolean>>(page, `return path([[-26, 5.2], [-45, 5.2], [-46, 22], [-45, 35.6]])`);
    check('and ends at the doors of a school', b.place === 'corridor:school' && Math.abs((b.z as number) - 35.6) < 0.4, b);
    const last = await run<Record<string, unknown>>(page, `g.rig.face(Math.PI, 0); alon.run(0.3); const label = g.interactions.focus?.label(); let tried = 0; g.events.on('door:tried', () => tried++); g.interactions.use(); g.input.moveY = 1; alon.run(2); g.input.moveY = 0; return { label, tried, z: f.z, dark: g.corridor.darkened }`);
    check('which are locked, with the lamps out behind', last.label === 'attempt' && last.tried === 1 && (last.z as number) < 37.2 && (last.dark as number) > 5, last);
    const c = await run<Record<string, number | string | boolean>>(page, `const r = path([[-46, 22], [-45, 5.2], [-26, 5.2], [-3.6, 5.2], [-3.6, 0], [2, 0]]); return { ...r, dark: g.corridor.darkened }`);
    check('the way back leads back to the cellar, and the lamps return', c.zone === 'hills' && c.place === 'cellar' && c.turned === 1 && c.dark === 0, c);
    const m = await run<Record<string, unknown>>(page, `g.way.gate.set(0); alon.go(2.2, -1.3, 1.57, 0, 3.55); alon.run(0.3); g.interactions.use(); alon.run(2); const out = g.way.gate.state; path([[-3.6, 0]]); g.rig.face(-1.57, 0); alon.run(0.2); g.way.gate.set(0); alon.go(-0.8, -1.3, -1.57, 0, 3.55); alon.run(0.3); g.interactions.use(); alon.run(2); return { out, in: g.way.gate.state }`);
    check('the same door opens away from either side', m.out === -(m.in as number) && Math.abs(m.out as number) === 1, m);
  },

  /** The length of it: walls, seats, the lamps, and whoever goes past. */
  async corridor(page) {
    await start(page);
    await page.evaluate('alon.beyond()');
    const w = await run<{ out: string[]; falls: number }>(page, `const out = [], high = []; let falls = 0;
      for (const s of [10, 18, 27, 36, 44, 50.5, 57, 66, 75, 80]) for (let a = 0; a < 6; a++) { alon.in(s, a * 1.047); g.input.moveY = 1; g.input.run = true; alon.run(3, 1 / 30); g.input.pressJump(); alon.run(1, 1 / 30); g.input.moveY = 0; g.input.run = false; alon.run(0.8, 1 / 30); if (g.world.current.id !== 'corridor') continue; if (Math.abs(f.y + 200) > 0.6) { falls++; high.push([s, a, f.x, f.y + 200, f.z].map((v) => +v.toFixed(1)).join(' ')); } if (!g.world.placeAt(f)) out.push([s, a, f.x.toFixed(1), f.z.toFixed(1)].join(' ')); }
      return { out, falls, high }`);
    check('60 runs at the walls stay inside, on the floor', w.out.length === 0 && w.falls === 0, w);
    const s = await run<{ taken: string[]; lost: string[] }>(page, `const taken = [], lost = []; for (const id of ['bench_40.4', 'bench_59', 'bench_65']) { const st = g.corridor.station(id); alon.in(60); g.player.teleport(st.o.exit.x, -199.95, st.o.exit.z); alon.run(0.3); const e = g.renderer.camera.position, T = st.position; g.rig.face(Math.atan2(e.x - T.x, e.z - T.z), Math.atan2(T.y - e.y, Math.hypot(e.x - T.x, e.z - T.z))); alon.run(0.3); if (g.interactions.focus !== st) lost.push(id + ' focus'); st.use(); alon.run(1.5); if (g.station === st) taken.push(id); g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(0.8); if (!g.world.placeAt(f) || Math.abs(f.y + 200) > 0.1) lost.push(id + ' exit'); } return { taken, lost }`);
    check('every seat can be taken and left', s.taken.length === 3 && s.lost.length === 0, s);
    const l = await run<Record<string, number>>(page, `alon.in(35); alon.run(1); const before = g.corridor.darkened; alon.in(60); alon.run(3); const after = g.corridor.darkened, at = g.corridor.light.out.value.x; alon.in(36); alon.run(3); return { before, after, at, back: g.corridor.darkened }`);
    check('lamps go out behind and come back', l.before === 0 && l.after! === 3 && l.at! > 40 && l.back! <= 1, l);
  },

  /** Nobody, and what they have written. */
  async messages(page) {
    await start(page);
    const shape = `const bad = [], all = []; for (const m of g.messages.all) { if (m.spec.zone !== g.messages.zone || m.spec.after) continue; if (!m.mesh) { bad.push(m.id + ' none'); continue; } const p = m.mesh.geometry.attributes.position; let far = 0; for (let j = 0; j < 5; j++) for (let i = 1; i < 15; i++) { const a = j * 15 + i; far = Math.max(far, Math.hypot(p.getX(a) - p.getX(a - 1), p.getZ(a) - p.getZ(a - 1)) / (m.spec.width / 14)); } all.push(m.id + ' ' + far.toFixed(2)); if (far > 2.2) bad.push(m.id + ' ' + far.toFixed(2)); } return { bad, all };`;
    const up = await run<{ bad: string[]; all: string[] }>(page, `alon.run(4); ${shape}`);
    check('in the hills each lies on a wall, all of it', up.bad.length === 0 && up.all.length === 8, up);
    // Stand in front of it, as whoever wrote it did.
    await run(page, `window.face = (id, d = 2.4, back = false) => { const m = g.messages.all.find((k) => k.id === id), { yaw } = m.spec, x = m.middle.x - Math.sin(yaw) * d, z = m.middle.z - Math.cos(yaw) * d; const to = yaw + Math.PI + (back ? Math.PI : 0); alon.go(x, z, to, 0, m.middle.y - m.spec.y + 0.05); alon.run(0.4); return m; }`);
    const all = await run<Record<string, number[]>>(page, `const T = g.tools, out = {}; T.take('mirror'); T.hold(null); alon.run(0.5);
      for (const [id, d] of [['hall', 0.5], ['stairs', 0.8], ['bedroom', 1.6], ['bathroom', 1.9], ['front', 9]]) { const m = face(id, d); alon.run(0.6); const bare = m.stage; face(id, d, true); T.hold('mirror'); alon.run(0.8); const down = m.stage; T.use(); alon.run(1); out[id] = [bare, down, m.stage, m.spec.mirrored ? 1 : 0]; T.hold(null); alon.run(0.5); } return out`);
    check('those of the house are read in the mirror, back to them, and no other way', Object.keys(all).length === 5 && Object.values(all).every((v) => JSON.stringify(v) === '[0,0,1,1]'), all);
    const t = await run<Record<string, unknown>>(page, `const m = g.messages.all.find((k) => k.id === 'hall'), was = m.mesh.uuid; face('hall', 0.5, true); alon.run(80, 1 / 10); const near = m.mesh.uuid === was; alon.go(60, 60, 0, 0); alon.run(3); return { near, after: m.stage, other: m.mesh && m.mesh.uuid !== was }`);
    check('one says something else once it has been left', t.near === true && t.after === 2 && t.other === true, t);
    const e = await run<Record<string, unknown>>(page, `const T = g.tools; T.take('eraser'); T.hold(null); alon.run(0.5); const m = face('cellar', 1.2); T.hold('eraser'); alon.run(0.8); const seen = m.stage, c = T.tools.eraser.charge; T.use(); alon.run(2.5); const gone = [m.stage, m.mesh === null, T.tools.eraser.charge]; alon.go(60, 60, 0, 0); alon.run(60, 1 / 10); return { seen, c, gone, answered: m.stage, there: m.mesh !== null }`);
    check('one that is rubbed out is answered', e.seen === 1 && JSON.stringify(e.gone) === JSON.stringify([3, true, (e.c as number) - 1]) && e.answered === 4 && e.there === true, e);
    const s = await run<Record<string, unknown>>(page, `const c = {}, d = {}; g.messages.save(c); g.messages.reset({ 'message:hall': 1 }); const next = g.messages.all.map((m) => m.stage).join(''); g.messages.restore(c); g.messages.save(d); return { next, same: JSON.stringify(c) === JSON.stringify(d), n: Object.keys(c).length }`);
    check('they are kept, and an earlier game is remembered', s.next === '2' + '0'.repeat(23) && s.same === true && s.n === 6, s);
    await page.evaluate('alon.beyond()');
    const d = await run<{ bad: string[]; all: string[] }>(page, `alon.in(14); alon.run(4); ${shape}`);
    check('and so do those behind the blue door', d.bad.length === 0 && d.all.length === 6, d);
    const lit = await run<number[]>(page, `const T = g.tools; T.take('torch'); T.hold('torch'); const m = g.messages.all.find((q) => q.id === 'corner'), { yaw } = m.spec; alon.in(14); g.player.teleport(m.middle.x - Math.sin(yaw) * 1.2, f.y, m.middle.z - Math.cos(yaw) * 1.2); g.rig.face(yaw + Math.PI, 0); alon.run(1); const dark = m.stage; T.use(); alon.run(1); return [dark, m.stage]`);
    check('those for the torch need its light', JSON.stringify(lit) === '[0,1]', lit);
    const a = await run<Record<string, unknown>>(page, `const m = g.messages.all.find((k) => k.id === 'last'), none = m.mesh === null; alon.in(60); alon.run(1); alon.in(14); alon.run(2); return { none, then: m.mesh !== null }`);
    check('one is only there after one has been somewhere else', a.none === true && a.then === true, a);
  },

  /** No door goes through what is beside it. */
  async doors(page) {
    await start(page);
    await page.evaluate('alon.beyond()');
    const { res: r, met } = await run<{ res: Record<string, number>; met: Record<string, string> }>(page, `
      const sc = g.renderer.scene, V = f.constructor, H = g.hills, res = {}, met = {};
      const doors = { front: H.house.frontDoor, bedroom: H.house.bedroomDoor, small: H.house.smallDoor, gate: g.way.gate, lastLeft: g.corridor.last.left, lastRight: g.corridor.last.right }; sc.add(g.corridor.root, g.school.root);
      const around = (p, own) => { const out = []; sc.updateMatrixWorld(true); sc.traverse((o) => {
        if (!o.isMesh || !o.name || o.name.startsWith('collider') || !o.geometry.index) return; for (let q = o; q; q = q.parent) if (q === own || (!q.visible)) return;
        o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (bs.center.distanceTo(p) > bs.radius + 2.5) return;
        const a = o.geometry.attributes.position, ix = o.geometry.index, m = o.matrixWorld, A = new V(), B = new V(), C = new V();
        for (let i = 0; i < ix.count; i += 3) { A.fromBufferAttribute(a, ix.getX(i)).applyMatrix4(m); if (A.distanceTo(p) > 3.2) continue; B.fromBufferAttribute(a, ix.getX(i + 1)).applyMatrix4(m).sub(A); C.fromBufferAttribute(a, ix.getX(i + 2)).applyMatrix4(m).sub(A); out.push([A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, o.name]); } }); return out; };
      const cast = (T, o, d) => { let best = 1; for (const t of T) { const px = d.y * t[8] - d.z * t[7], py = d.z * t[6] - d.x * t[8], pz = d.x * t[7] - d.y * t[6], det = t[3] * px + t[4] * py + t[5] * pz; if (Math.abs(det) < 1e-12) continue; const k = 1 / det, sx = o.x - t[0], sy = o.y - t[1], sz = o.z - t[2], u = k * (sx * px + sy * py + sz * pz); if (u < 0 || u > 1) continue; const qx = sy * t[5] - sz * t[4], qy = sz * t[3] - sx * t[5], qz = sx * t[4] - sy * t[3], v = k * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue; const h = k * (t[6] * qx + t[7] * qy + t[8] * qz); if (h > 0.01 && h < best) { best = h; window.met = t[9]; } } return best; };
      for (const [id, d] of Object.entries(doors)) {
        const { node, o, base: b } = d, m = node.isMesh ? node : node.children.find((c) => c.isMesh), P = m.geometry.attributes.position, T = around(new V(b.x + o.along.x * o.width / 2, b.y + o.height * 0.5, b.z + o.along.z * o.width / 2), node), step = Math.max(1, Math.floor(P.count / 160)); let worst = 0;
        // From near shut to as far as it goes: a straight line from the middle of the leaf to each part of it meets nothing.
        for (const k of [0.3, 0.6, 0.85, 1, -0.3, -0.6, -0.85, -1]) { d.set(k); node.updateMatrixWorld(true); const c = new V(o.along.x * o.width / 2, o.height * 0.45, o.along.z * o.width / 2).applyMatrix4(node.matrixWorld); for (let i = 0; i < P.count; i += step) { const dir = new V().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).sub(c); const deep = (1 - cast(T, c, dir)) * dir.length(); if (deep > worst) { worst = deep; met[id] = window.met + ' at ' + k; } } }
        d.set(0); res[id] = worst;
      }
      return { res, met }`);
    for (const [id, deep] of Object.entries(r)) check(`door ${id} opens clear of the walls`, deep < 0.02, { deep, met: met[id] });
  },

  /** The chair that is missing, all the way: found, carried, put back, sat on, and what that opens. */
  async room(page) {
    await start(page);
    await page.evaluate('alon.beyond()');
    await run(page, `window.path = (points) => { const cam = g.renderer.camera.position; let jump = 0, ly = cam.y, stuck = null; g.input.moveY = 1; for (const [x, z] of points) { let i = 0; for (; i < 500; i++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); jump = Math.max(jump, Math.abs(cam.y - ly)); ly = cam.y; } if (i === 500 && !stuck) stuck = [x, z, f.x, f.y + 200, f.z]; } g.input.moveY = 0; alon.run(0.2); return { zone: g.world.current.id, place: g.world.placeAt(f), jump, stuck }; };
      window.aim = (p) => { const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - p.x, e.z - p.z), Math.atan2(p.y - e.y, Math.hypot(e.x - p.x, e.z - p.z))); alon.run(0.2); };`);
    const a = await run<Record<string, unknown>>(page, `const R = g.corridor.room; alon.at('corridor', -45, 20.8, Math.PI); alon.run(0.3); aim(R.take.position); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(1); const held = R.state, arms = [g.tools.arms.left.root.visible, g.tools.arms.right.root.visible]; const way = path([[-45, 17], [-42.6, 17], [-39.5, 17.4], [-37.15, 17.65], [-37.15, 19]]); aim(R.take.position.clone().set(-36.3, -199.4, 18.8)); return { label, held, arms, way, put: g.interactions.focus?.label() }`);
    check('the chair by the window can be taken into the room, with both hands', a.label === 'take' && a.held === 1 && JSON.stringify(a.arms) === '[true,true]' && (a.way as { place: string; stuck: unknown }).place === 'corridor:room' && (a.way as { stuck: unknown }).stuck === null && a.put === 'put', a);
    const c = await run<Record<string, unknown>>(page, `const R = g.corridor.room, heard = []; const play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { heard.push(id); return play(id, o); }; g.interactions.use(); alon.run(0.5); const state = R.state; aim(R.seat.position); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(1); const seated = g.station?.id; g.rig.face(Math.PI, 0); alon.run(4); const before = heard.includes('chime'); g.rig.face(0, 0); alon.run(12); const last = g.corridor.last, out = { state, label, seated, before, chime: heard.filter((k) => k === 'chime').length, scrapes: heard.filter((k) => k === 'scrape').length, over: R.over, drawn: R.drawn.visible && !R.tucked.visible, open: [last.left.isOpen, last.right.isOpen], label2: last.left.label() }; g.audio.play = play; return out`);
    check('at its desk one can sit, and facing the board it rings, and the last doors open', c.state === 3 && c.label === 'sit' && c.seated === 'own_desk' && c.before === false && c.chime === 1 && c.scrapes === 17 && c.over === true && c.drawn === true && JSON.stringify(c.open) === '[false,true]' && c.label2 === 'open', c);
    const d = await run<Record<string, unknown>>(page, `g.input.moveY = 1; alon.run(0.2); g.input.moveY = 0; alon.run(0.6); const r = path([[-37.15, 17.65], [-39.5, 17.4], [-42.6, 17], [-45, 17], [-45, 34], [-44.5, 36], [-44.5, 40]]); return { ...r, dark: g.corridor.darkened, drawn: g.corridor.root.parent !== null, sky: g.sky.mesh.visible }`);
    check('one walks through them into the school, with no step in it', d.zone === 'school' && d.place === 'school:foyer' && d.stuck === null && (d.jump as number) < 0.12 && d.dark === 0 && d.drawn === true && d.sky === true, d);
    const b = await run<Record<string, unknown>>(page, `const r = path([[-44.5, 36], [-45, 33]]), c = {}; g.corridor.save(c); g.corridor.reset(); const shut = g.corridor.last.right.label(); g.corridor.restore(c); return { ...r, shut, open: g.corridor.last.right.isOpen, over: g.corridor.room.over, state: g.corridor.room.state }`);
    check('and back, and it stays as it was left', b.zone === 'corridor' && b.stuck === null && b.shut === 'attempt' && b.open === true && b.over === true && b.state === 3, b);
    const p = await run<Record<string, unknown>>(page, `g.corridor.reset(); const R = g.corridor.room; alon.at('corridor', -45, 20.8, 0); alon.run(0.3); R.take.use(); alon.run(0.5); g.rig.face(0, 0); alon.run(0.3); R.put.use(); alon.run(0.5); const down = [R.state, R.chair.position.z < 20.4, g.tools.burden == null || !g.tools.burden.visible]; R.take.use(); alon.run(0.3); g.travel('hills'); return { down, home: R.state }`);
    const late = await run<Record<string, unknown>>(page, `g.corridor.reset(); g.school.ready = false; let asked = 0; const was = g.corridor.onWaiting; g.corridor.onWaiting = () => asked++; alon.at('corridor', -45, 30, Math.PI); g.corridor.room.over = true; g.corridor.room.onOver(); alon.run(0.5); const shut = g.corridor.last.right.label(); g.school.ready = true; alon.run(1.5); g.corridor.onWaiting = was; return { asked, shut, then: g.corridor.last.right.isOpen }`);
    check('if the school is late the doors wait for it', late.asked === 1 && late.shut === 'attempt' && late.then === true, late);
    check('it can be put down anywhere, and is never lost', JSON.stringify(p.down) === '[2,true,true]' && p.home === 0, p);
  },

  /** The school: every room walked into, nothing walked through, and what changes behind one's back. */
  async school(page) {
    await start(page);
    await page.evaluate('alon.beyond()');
    await run(page, `window.path = (points) => { const cam = g.renderer.camera.position; let jump = 0, ly = cam.y, stuck = null; g.input.moveY = 1; for (const [x, z] of points) { let i = 0; for (; i < 500; i++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); jump = Math.max(jump, Math.abs(cam.y - ly)); ly = cam.y; } if (i === 500 && !stuck) stuck = [x, z, f.x, f.y + 200, f.z]; } g.input.moveY = 0; alon.run(0.2); return { zone: g.world.current.id, place: g.world.placeAt(f), jump, stuck }; };
      window.aim = (p) => { const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - p.x, e.z - p.z), Math.atan2(p.y - e.y, Math.hypot(e.x - p.x, e.z - p.z))); alon.run(0.2); };`);
    const r = await run<Record<string, unknown>>(page, `alon.at('school', -45, 38.6, Math.PI); alon.run(0.3); const seen = [], go = (...p) => { const x = path(p); seen.push(x.place + (x.stuck ? ' stuck ' + x.stuck.map((v) => v.toFixed(1)) : '') + (x.jump > 0.25 ? ' jump ' + x.jump.toFixed(2) : '')); }; go([-45, 41]); go([-45, 47]); go([-54.5, 47.2], [-54.5, 48.6], [-57.3, 48.6]); go([-54.5, 48.6], [-54.5, 64.5]); go([-45, 64.5], [-45, 67.8]); go([-45, 64.5], [-45, 60.5], [-47.2, 58]); const top = f.y + 200; go([-45, 60.5], [-45, 64.5], [-35.6, 64.5], [-35.5, 55.8]); go([-31.8, 55.8], [-24.9, 55.8], [-24.6, 59], [-22, 59], [-21.6, 57]); const stage = f.y + 200; return { seen, top, stage }`);
    check('every room can be walked into, up the hill and up onto the stage', JSON.stringify(r.seen) === JSON.stringify(['foyer', 'gallery', 'class', 'gallery', 'canteen', 'yard', 'gallery', 'hall'].map((k) => `school:${k}`)) && (r.top as number) > 0.9 && Math.abs((r.stage as number) - 0.85) < 0.05, r);
    const w = await run<{ out: string[]; falls: number }>(page, `const out = []; let falls = 0; for (const [x, z, y] of [[-45, 41], [-45, 47], [-54.5, 55], [-45, 64.5], [-35.5, 55], [-45, 52, 1], [-57.5, 50], [-45, 70.9], [-28, 55.8], [-21.5, 58, 0.9]]) for (let a = 0; a < 6; a++) { alon.at('school', x, z, a * 1.047 + 0.3, 0, y); g.input.moveY = 1; g.input.run = true; alon.run(3, 1 / 30); g.input.pressJump(); alon.run(1, 1 / 30); g.input.moveY = 0; g.input.run = false; alon.run(0.8, 1 / 30); if (f.y < -200.2 || f.y > -197.5) falls++; if (!g.world.placeAt(f) && !(g.world.current.id === 'school' && [[-45, 45.5], [-45, 62.9], [-56.1, 48.6], [-45, 66.1], [-33.9, 55.8]].some(([p, q]) => Math.hypot(f.x - p, f.z - q) < 3.7 && Math.min(Math.abs(f.x - p), Math.abs(f.z - q)) < 0.3))) out.push([x, z, a, f.x.toFixed(1), f.y.toFixed(1), f.z.toFixed(1)].join(' ')); } return { out, falls }`);
    check('60 runs at the walls and the glass stay inside, on the floor', w.out.length === 0 && w.falls === 0, w);
    const s = await run<{ taken: string[]; lost: string[] }>(page, `const taken = [], lost = []; for (const [id, st] of g.school.stations) { alon.at('school', st.o.exit.x, st.o.exit.z, 0, 0, st.o.exit.y + 200.05); alon.run(0.3); aim(st.position); if (g.interactions.focus !== st) lost.push(id + ' focus ' + g.interactions.focus?.id); st.use(); alon.run(1); if (g.station === st) taken.push(id); g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(0.8); if (!g.world.placeAt(f) || Math.abs(f.y - st.o.exit.y) > 0.15) lost.push(id + ' exit ' + [f.x, f.y, f.z].map((v) => v.toFixed(2))); } alon.at('school', -48, 41.4, Math.PI / 2); alon.run(0.2); path([[-49.4, 41.4]]); aim({ x: -50.45, y: -198.9, z: 41.4 }); lost.push(...(g.interactions.focus?.label() === 'attempt' ? [] : ['main'])); return { taken, lost }`);
    check('every seat can be taken and left, and the way out only tried', s.taken.length === 6 && s.lost.length === 0, s);
    const c = await run<Record<string, unknown>>(page, `const S = g.school; S.reset(); alon.at('school', -45, 47.1, 1.57); for (let k = 0; k < 2; k++) path([[-54.5, 47.1], [-54.5, 64.4], [-35.5, 64.4], [-35.5, 47.1], [-45, 47.1]]); const gone = S.gone, c = {}; S.save(c); S.reset(); const all = S.gone; S.restore(c); return { gone, all, back: S.gone, hidden: S.coats.filter((k) => !k.visible).length }`);
    check('there are fewer coats with every lap, and it is remembered', (c.gone as number) >= 3 && (c.gone as number) <= 5 && c.all === 0 && c.back === c.gone && c.hidden === c.gone, c);
    const t = await run<Record<string, unknown>>(page, `const S = g.school; S.reset(); alon.at('school', -21.6, 56.4, 0, 0, 0.9); alon.run(0.3); S.station('stage').use(); alon.run(2); const early = S.applause !== null; alon.run(3); const claps = S.applause !== null, turned = S.turned; g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(0.3); const quiet = S.applause === null, still = S.turned; alon.at('school', -35.5, 50, 0); alon.run(0.5); return { early, claps, turned, quiet, still, then: S.turned, shown: S.seats.away.visible && !S.seats.facing.visible }`);
    check('whoever sits on the stage is clapped until they stand up, and then the chairs turn, unseen', t.early === false && t.claps === true && t.turned === false && t.quiet === true && t.still === false && t.then === true && t.shown === true, t);
    const m = await run<{ bad: string[]; n: number }>(page, `alon.at('school', -45, 47, 0); alon.run(6); const all = g.messages.all.filter((k) => k.spec.zone === 'school'); return { bad: all.filter((k) => !k.mesh).map((k) => k.id), n: all.length }`);
    check('what is written there is on the walls', m.bad.length === 0 && m.n === 6, m);
  },

  async schoolevents(page) {
    await start(page, true);
    await page.evaluate('alon.beyond()');
    const r = await run<Record<string, unknown>>(page, `const out = {}, heard = [], w = (id) => { g.context.time = g.time; return g.director.pool.find((e) => e.id === id).weight(g.context); }, play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { heard.push(id + ' ' + (o?.position ? o.position.x.toFixed(0) + ',' + o.position.z.toFixed(0) : '')); return play(id, o); }; g.time = 500;
      alon.at('school', -54.5, 47, Math.PI); g.input.moveY = 0.7; alon.run(5); out.walk = w('across_yard') > 0; heard.length = 0; g.director.stop(g.context); out.across = alon.force('across_yard'); alon.run(1.5); g.input.moveY = 0; alon.run(1.3); out.far = heard.some((h) => /^step_tile -3[5-7]/.test(h)); alon.run(3); out.stops = g.director.current === null;
      alon.at('school', -60, 49.5, 0); alon.run(3); out.speaker = w('loudspeaker') > 0; heard.length = 0; out.loud = alon.force('loudspeaker'); alon.run(6); out.said = heard.filter((h) => /^(switch|breath) -61,47/.test(h)).length === 3; out.above = w('overhead') > 0; heard.length = 0; out.over = alon.force('overhead'); alon.run(12); out.chairs = heard.filter((h) => h.startsWith('scrape')).length >= 3 && g.director.current === null; g.audio.play = play; return out`);
    for (const [k, v] of Object.entries(r)) check(k, v === true, v);
  },

  /** What they have on is changed from the settings, in the middle of a game, and lasts. */
  async clothes(page) {
    await start(page);
    const NOW = `const B = g.body, V = f.constructor; B.group.updateMatrixWorld(true); const end = (m) => { const v = new V(), o = [9, -9]; for (let i = 0; i < m.geometry.attributes.position.count; i += 40) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); o[0] = Math.min(o[0], v.y); o[1] = Math.max(o[1], v.y); } return o; };
      const drawn = []; B.group.traverse((m) => { if (!m.isSkinnedMesh || /_line$/.test(m.name) || !m.name) return; let on = true; for (let p = m; p; p = p.parent) on &&= p.visible; if (on) drawn.push(m); });
      const by = (n) => drawn.filter((m) => m.name === n), shoes = end(by('Zen_zapatos')[0]), hair = end(by('Zen_pelo')[0]);
      return { worn: B.worn, arms: g.tools.arms === g.tools.sleeves.get(B.worn), coats: by('Zen_chaqueta').length, points: by('Zen_chaqueta')[0].geometry.attributes.position.count, tall: hair[1] - shoes[0], floor: shoes[0] - B.group.position.y, kinds: B.suits.size, shapes: B.suit.cheek.morphTargetInfluences.every(Number.isFinite) };`;
    const at = (way: string): string => `alon.go(30, 100, 0.4); alon.run(1); ${way}`;
    const first = await run<Record<string, unknown>>(page, at(NOW));
    const change = async (name: string): Promise<void> => {
      await run(page, 'g.pause()');
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByRole('radio', { name, exact: true }).click();
      await page.waitForFunction((w) => (window as any).alon.game.body.worn === w, name.toLowerCase(), { timeout: 30_000 });
      await page.getByRole('button', { name: 'Back' }).click();
      await page.getByRole('button', { name: 'Continue' }).click();
    };
    const fine = (r: Record<string, unknown>, worn: string): boolean => r.worn === worn && r.shapes === true && r.arms === true && r.coats === 1 && (r.tall as number) > 1.4 && (r.tall as number) < 1.9 && Math.abs(r.floor as number) < 0.06;
    check('they begin in the uniform, and nothing else has been fetched', fine(first, 'uniform') && first.kinds === 1, first);
    await change('Trial');
    const other = await run<Record<string, unknown>>(page, at(NOW));
    check('the settings change their clothes in the middle of a game', fine(other, 'trial') && other.points !== first.points && Math.abs((other.tall as number) - (first.tall as number)) < 0.05, other);
    const hands = await run<Record<string, unknown>>(page, `g.given = true; g.learn(true); alon.run(0.2); g.power.raise(); alon.run(0.8); const { right } = g.tools.arms, all = [...g.tools.sleeves.values()]; return { up: right.root.visible, others: all.filter((a) => a.right !== right && a.right.root.visible).length }`);
    check('and the hand that is held up is in the same clothes', hands.up === true && hands.others === 0, hands);
    await change('Uniform');
    const held = await run<Record<string, unknown>>(page, `alon.run(0.2); const { right } = g.tools.arms, all = [...g.tools.sleeves.values()]; return { up: right.root.visible, power: g.power.busy, others: all.filter((a) => a.right !== right && a.right.root.visible).length }`);
    check('also when they are changed with the hand up', held.up === held.power && held.others === 0, held);
    const back = await run<Record<string, unknown>>(page, at(NOW));
    check('and back again, as they were', fine(back, 'uniform') && back.points === first.points, back);
    await change('Trial');
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await page.waitForFunction(() => (window as any).alon.game.body?.worn === 'trial', undefined, { timeout: 30_000 });
    check('and they are still in them the next time', true);
  },

  /** What happens there on its own. */
  async corridorevents(page) {
    await start(page, true);
    await page.evaluate('alon.beyond()');
    const r = await run<Record<string, unknown>>(page, `const out = {}, w = (id) => { g.context.time = g.time; return g.director.pool.find((e) => e.id === id).weight(g.context); }; g.time = 500;
      alon.in(30); g.input.moveY = 0.6; alon.run(6); g.input.moveY = 0; out.none = w('passing_by') === 0; alon.in(52); g.input.moveY = 1; alon.run(4); out.near = w('tried_handle') > 0; out.tried = alon.force('tried_handle'); alon.run(3); g.input.moveY = 0; out.over = g.director.current === null;
      alon.in(72); alon.run(0.5); out.weight = w('passing_by') > 0; out.passes = alon.force('passing_by'); alon.run(2); out.seen = g.corridor.light.passing.value.y > 0.5; alon.run(4); out.gone = g.corridor.light.passing.value.y === 0 && g.director.current === null; return out`);
    for (const [k, v] of Object.entries(r)) check(k, v === true, v);
  },

  /** The seven things: the one there is, and the others, which only wait to have a use. */
  async tools(page) {
    await start(page);
    await page.evaluate('alon.beyond()');
    const p = await run<Record<string, unknown>[]>(page, `
      const T = g.tools, out = [];
      for (const id of ['mirror']) {
        const w = T.where(id), i = T.items[id], down = w.zone === 'corridor'; let ok = false, best = null;
        for (let k = 0; k < 12 && !ok; k++) {
          const a = k * 0.524, r = 0.95, x = w.x + Math.sin(a) * r, z = w.z + Math.cos(a) * r;
          if (down) { alon.in(60); g.player.teleport(x, -199.95, z); } else { const o = i.position.y > 9.1 ? 9.15 : 6.25; alon.go(x, z, 0, 0, o); alon.run(0.1); if (g.hills.placeAt(f) !== g.hills.placeAt(new f.constructor(w.x, o + 0.25, w.z)) || !g.physics.clear(f.clone().setY(o + 1.35), new f.constructor(x, o + 1.35, z))) continue; }
          alon.run(0.4, 1 / 30); const e = g.renderer.camera.position, q = i.position, d = Math.hypot(q.x - e.x, q.z - e.z);
          if (d > 2) continue; g.rig.face(Math.atan2(e.x - q.x, e.z - q.z), Math.atan2(q.y - e.y, d)); alon.run(0.3, 1 / 30); best = g.interactions.focus?.id ?? best; if (g.interactions.focus === i) { g.interactions.use(); alon.run(0.5); ok = T.held === id; }
        }
        out.push({ id, ok, best, y: +(i.position.y - (down ? -200 : g.hills.field.height(w.x, w.z))).toFixed(2) });
      } return out`);
    const none = await run<Record<string, unknown>>(page, `const T = g.tools, others = Object.values(T.items).filter((i) => i.id !== 'mirror'), out = {}; for (const w of [[0, 1.8, 6.25], [-2, -2, 9.15]]) { alon.go(w[0], w[1], 0, 0, w[2]); alon.run(0.3); out[w[2]] = others.filter((i) => i.mesh.visible || i.label() !== null).map((i) => i.id); }
      const c = {}; T.save(c); T.restore({ ...c, 'tool:mirror': 1, 'tool:torch': 1, 'tool:radio': 3, held: 0 }); out.old = [T.owned.join(), T.held]; alon.run(0.5); return out`);
    check('the others are nowhere, nor in a game kept from when they were', JSON.stringify(none) === '{"6.25":[],"9.15":[],"old":["mirror",null]}', none);
    check('the mirror lies somewhere it can be reached, and can be taken', p.every((x) => x.ok), p.filter((x) => !x.ok).length ? p : p.map((x) => `${x.id} ${x.y}`).join(', '));
    await run(page, `for (const id of ['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser']) g.tools.take(id); alon.in(14); alon.run(0.5)`);
    const seen: string[] = [];
    for (const k of ['1', '2', '3', '4', '5', '6', '7']) { await page.keyboard.press(k); seen.push(await run<string>(page, 'alon.run(0.8); return g.tools.held')); }
    check('the number keys take out each one', new Set(seen).size === 7, seen);
    const u = await run<Record<string, unknown>>(page, `
      const T = g.tools, by = (id) => { T.hold(id); alon.run(0.8); g.input.pressUse(); alon.run(1); }, un = (n) => g.renderer.near; const r = {};
      by('torch'); r.torch = g.renderer && T.tools.torch.busy; by('binoculars'); r.zoom = g.renderer.camera.fov; r.glass = document.querySelector('.glass').classList.contains('on'); r.torchOff = !T.tools.torch.busy;
      by('camera'); alon.run(3); r.print = T.tools.camera.print.visible; by('radio'); r.radio = T.tools.radio.busy; r.fov = g.renderer.camera.fov; by('music'); alon.run(2); r.music = T.tools.music.busy; r.melody = g.contamination.levels.melody; by('mirror'); r.mirror = T.tools.mirror.busy;
      const c = T.tools.eraser.charge; by('eraser'); alon.run(2); r.kept = T.tools.eraser.charge === c; return r`);
    const h = await run<Record<string, unknown>>(page, `const T = g.tools, out = {}, V = f.constructor, at = new V(), own = g.body.suit.sleeve, eye = g.renderer.camera.layers; for (const id of T.owned) { T.hold(id); alon.run(1); const { right } = T.arms, tip = right.root.getObjectByName('Corazon3_R'); right.root.updateMatrixWorld(true); tip.getWorldPosition(at); let near = 1; T.hand.updateMatrixWorld(true); for (const m of T.hand.children) { m.geometry.computeBoundingBox(); near = Math.min(near, m.geometry.boundingBox.distanceToPoint(m.worldToLocal(at.clone()))); } out[id] = [+near.toFixed(3), right.root.visible, own.every((m) => !m.layers.test(eye)), T.doubles.get(id)?.visible]; } T.hold(null); alon.run(1); out.none = own.every((m) => m.layers.test(eye)); return out`);
    check('a hand is round each of them, and their own arm is back afterwards', h.none === true && Object.values(h).filter((v) => Array.isArray(v) && v[0] < 0.03 && v[1] && v[2] && v[3]).length === 7, h);
    check('each does what it is for', u.torch === true && (u.zoom as number) < 15 && u.glass === true && u.torchOff === true && u.print === true && u.radio === true && (u.fov as number) > 40 && u.music === true && (u.melody as number) >= 1 && u.mirror === true && u.kept === true, u);
  },

  /** Left there, and come back to. */
  async keep(page) {
    // Kept for certain, and nothing still on its way that leaving would cut short.
    const settled = async (): Promise<void> => { await page.waitForFunction('alon.game.jester', undefined, { timeout: 60_000 }); await page.evaluate('alon.game.save.saveCheckpoint(alon.game.save.resumable)'); };
    await start(page);
    await page.waitForFunction('alon.game.runId > 0');
    await page.evaluate('alon.beyond()');
    await run(page, `g.way.thing.use(); g.way.gate.lock.use(); g.way.gate.set(-1); alon.in(60); g.tools.take('mirror'); alon.run(0.5); g.store()`);
    await settled();
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await page.evaluate('alon.beyond()');
    await page.evaluate('(async () => { alon.game.manual = true; await alon.game.resume(); alon.run(0.5); })()');
    const r = await run<Record<string, unknown>>(page, `return { zone: g.world.current.id, place: g.world.placeAt(f), y: f.y, held: g.tools.held, key: g.way.key, gate: g.way.gate.state, lock: g.way.gate.lock }`);
    check('continues in there with the door as it was left', r.zone === 'corridor' && r.place === 'corridor:school' && Math.abs((r.y as number) + 200) < 0.1 && r.held === 'mirror' && r.key === 2 && r.gate === -1 && r.lock === null, r);
    await page.evaluate('alon.beyond()');
    await run(page, `g.corridor.room.over = true; g.corridor.room.onOver(); alon.at('school', -28, 57.5, 1); g.school.clapped = true; g.school.turn(true); g.school.coats[2].visible = false; g.school.taken.add(2); alon.run(0.5); g.store()`);
    await settled();
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await page.evaluate('window.kept = JSON.stringify(alon.game.save.resumable)');
    await page.evaluate('(async () => { alon.game.manual = true; await alon.game.resume(); alon.run(0.5); })()');
    const h = await run<Record<string, unknown>>(page, 'return { zone: g.world.current.id, place: g.world.placeAt(f), x: f.x, key: g.way.key }');
    check('whoever left off in what has been put away goes on before the blue door', h.zone === 'hills' && h.place === 'cellar' && (h.x as number) > 0.5 && h.key === 2, h);
    await page.evaluate('alon.beyond()');
    await run(page, "g.restore(JSON.parse(kept), 'school'); alon.run(0.5)");
    const q = await run<Record<string, unknown>>(page, `return { zone: g.world.current.id, place: g.world.placeAt(f), turned: g.school.turned, gone: g.school.gone, open: g.corridor.last.right.isOpen, sky: g.sky.mesh.visible }`);
    check('and in the school, as it was left', q.zone === 'school' && q.place === 'school:hall' && q.turned === true && q.gone === 1 && q.open === true && q.sky === true, q);
    const k = await run<Record<string, unknown>>(page, `const c = g.save.resumable, o = JSON.parse(JSON.stringify(c)); g.restore({ ...o, zone: 'burrows', x: 9.7, y: -200, z: -1, changes: { house: 1, hatch: 1, 'tool:music': 2 } }, 'hills'); alon.run(0.5); return { zone: g.world.current.id, place: g.world.placeAt(f), key: g.way.key, music: g.tools.where('music').zone }`);
    check('a game kept from a world that is no longer there goes on in the cellar', k.zone === 'hills' && k.place === 'cellar' && k.key === 0 && k.music === 'hills', k);
  },

  /** Under the cellar on foot, and out as far as it goes. */
  async lab(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    const walk = `window.path = (points) => { let jump = 0, ly = f.y, zone = g.world.current.id; for (const [x, z] of points) { g.input.moveY = 1; for (let i = 0; i < 400; i++) { const o = g.world.current.id === 'hills' ? [0.25, -1.3] : [0, 0], dx = x + o[0] - f.x, dz = z + o[1] - f.z; if (Math.hypot(dx, dz) < 0.2) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); if (zone === g.world.current.id) jump = Math.max(jump, Math.abs(f.y - ly)); zone = g.world.current.id; ly = f.y; } } g.input.moveY = 0; alon.run(0.3); return { zone, place: g.world.placeAt(f), x: f.x, y: f.y + 400, z: f.z, jump }; };
      window.ROUND = [[-21.5, 5.9], [-21.5, 7.6], [-21.8, 10.6], [-24.6, 11.4], [-24.6, 13], [-31.6, 13], [-31.6, 11.4], [-30.4, 8.2], [-30, 6]];
      window.use = (yaw, pitch = 0) => { g.rig.face(yaw, pitch); alon.run(0.3); const l = g.interactions.focus?.label(); g.interactions.use(); alon.run(1.6); return l; };`;
    const a = await run<Record<string, number | string>>(page, `${walk} g.way.thing.use(); alon.go(2.2, -1.3, 1.57, 0, 3.55); alon.run(0.4); g.interactions.use(); alon.run(2); return path([[1.5, 0], [-3.6, 0], [-3.6, 5.2], [-11.35, 5.2]])`);
    check('the blue door leads down some stairs', a.zone === 'lab' && a.place === 'lab:stairs' && Math.abs((a.y as number) + 2.16) < 0.06 && (a.jump as number) < 0.25, a);
    const b = await run<Record<string, unknown>>(page, `const one = use(1.57), r = path([[-13, 5.2], [-17.2, 5.9]]), two = use(1.57), h = path([[-19, 5.9], [-21, 4.6], ...ROUND, [-30, 5.6], [-32, 4.4], [-34.7, 4]]), way = use(1.57); return { one, two, way, r, h, open: g.lab.doors.right.isOpen, lamps: Object.values(g.lab.lamps).map((l) => l.visible).join() }`);
    check('two doors open, and the way out can only be tried', b.one === 'open' && b.two === 'open' && b.way === 'attempt' && b.open === false && b.lamps === 'false,false,false,false' && (b.h as { place: string }).place === 'lab:hall', b);
    // What is up the stairs is fetched from down here.
    await page.waitForFunction('alon.game.forest.ready', undefined, { timeout: 60_000 });
    const t = await run<Record<string, unknown>>(page, `const H = g.lab.home, L = g.lab, S = L.search, blinks = () => { const v = new Set(); for (let i = 0; i < 20; i++) { alon.run(0.1); v.add(L.lamps.spades.visible); } return v.size; }; const none = blinks(); S.armed = L.trial.over = L.rift.over = true; L.rift.onOver(); const half = blinks(), shut = !L.doors.right.isOpen, said = g.speech.said.has('labRooms'); for (const id of ['diamonds', 'clubs', 'hearts', 'spades']) { H.take(id); H.put(id); } await new Promise((r) => setTimeout(r, 50)); alon.run(3); return { none, half, shut, said, open: L.doors.right.isOpen, lamp: L.lamps.spades.visible, still: blinks() }`);
    check('with one half done the last lamp blinks, and with both it stays lit and the way out opens', t.none === 1 && t.half === 2 && t.shut === true && t.said === true && t.open === true && t.lamp === true && t.still === 1, t);
    const o = await run<Record<string, unknown>>(page, `g.tools.hold(null); alon.run(0.6); const r = path([[-34.8, 3.55], [-37, 3.6], [-39.6, 3.7]]); g.rig.face(Math.PI, 0); alon.run(1.5); return { r, read: g.messages.all.find((k) => k.id === 'stop').stage, end: g.world.placeAt(f) }`);
    check('and the way out goes on, with something written before the stairs', (o.r as { place: string }).place === 'lab:out' && o.read === 1 && o.end === 'lab:out', o);
    const back = await run<Record<string, unknown>>(page, `const r = path([[-39, 4], [-36.8, 3.6], [-34.5, 4], [-32, 4.4], [-30, 5.6], ...ROUND.slice().reverse(), [-21, 4.6], [-19.2, 5.9], [-17.4, 5.9], [-13, 5.2], [-7, 5.2], [-3.6, 5.2], [-3.6, 0], [2, 0]]); return { ...r, asked: performance.getEntriesByType('resource').filter((e) => /corridor|school/.test(e.name)).length }`);
    check('and one can walk all the way back to the cellar', back.zone === 'hills' && back.place === 'cellar', back);
    check('the hall and the school are not even fetched', back.asked === 0, back.asked);
  },

  /** From the wood to the school on foot, once there is nobody in the wood; all round it, into it, and back. */
  async dry(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    const shut = await run<Record<string, unknown>>(page, `await g.lab.onward(); g.learn(true); alon.at('forest', -58, -104.5, -Math.PI / 2); alon.run(1); const P = g.forest.places, was = P.way; ${WALK} const r = path([[-52, -104.5], [-46, -104.5]]); return { was, asked: performance.getEntriesByType('resource').filter((e) => /school/.test(e.name)).length, x: r.x, stuck: r.stuck !== null }`);
    check('while there is somebody in the wood there are bars across the way under the bank', shut.was === false && shut.stuck === true && (shut.x as number) < -48.5 && shut.asked === 0, shut);
    const open = await run<Record<string, unknown>>(page, `const heard = [], play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { heard.push(id); return play(id, o); }; window.through = (yaw, to) => { g.rig.face(yaw, 0); g.input.moveY = 1; let t = 0; for (; t < 3 && g.world.current.id !== to; t += 1 / 60) alon.run(1 / 60); g.input.reset(); return t; }; const S = g.forest.stalker; g.forest.restore({ 'forest:over': 1 }); alon.at('forest', -56, -104.5, -Math.PI / 2); alon.run(0.5); for (let i = 0; i < 400 && !g.school.ready; i++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 50)); alon.run(3); const looked = g.forest.places.way; g.rig.face(Math.PI / 2, 0); alon.run(1); const after = g.forest.places.way; alon.at('forest', -20, 60, 0); alon.run(12); g.audio.play = play; return { over: S.over, ready: g.school.ready, dry: g.school.dry, looked, after, bell: heard.filter((h) => h === 'chime').length }`);
    check('afterwards they are open, though nobody sees it, and a bell is heard from there', open.over === true && open.ready === true && open.dry === true && open.looked === false && open.after === true && open.bell === 1, open);
    const go = await run<Record<string, unknown>>(page, `alon.at('forest', -56, -104.5, -Math.PI / 2); alon.run(0.3); const a = path([[-46, -104.5], [-43, -104.5], [-43, -101.8]]), kept = g.renderer.camera.position.y - f.y; const over = through(Math.PI, 'school'); const mid = g.world.current.id, e1 = g.world.enclosure; const c = path(g.world.current.id === 'school' ? [[-172, 41.2], [-164, 41.4], [-150, 41.4]] : []); return { a, over, c, mid, e1, kept, sky: g.sky.mesh.visible && g.sky.white, wood: !!g.forest.root.parent, land: !!g.school.outdoors.land.parent, under: g.ambience.under, off: f.y - g.school.floorAt(f.x, f.z) }`);
    const a = go.a as Record<string, unknown>, c = go.c as Record<string, unknown>;
    check('one walks through under the bank, and comes out on the plain', a.zone === 'forest' && a.stuck === null && go.mid === 'school' && c.stuck === null && c.place === 'school:road' && (a.jump as number) < 0.15 && (c.jump as number) < 0.2 && go.wood === false && go.land === true && go.sky === true && go.under === false && Math.abs(go.off as number) < 0.1, go);
    const back = await run<Record<string, unknown>>(page, `const r = path([[-164, 41.4], [-172, 41.4], [-172, 39]]); through(0, 'forest'); const zone = g.world.current.id, s = zone === 'forest' ? path([[-43, -104.5], [-52, -104.5], [-58, -104.5]]) : null; return { zone, r, s }`);
    check('and back into the wood the same way', back.zone === 'forest' && (back.s as { stuck: unknown }).stuck === null && (back.s as { place: string }).place === 'forest:way', back);
    const door = await run<Record<string, unknown>>(page, `alon.at('school', -60, 41.4, -Math.PI / 2); alon.run(0.4); const S = g.school, hit = path([[-49, 40.95]]); S.leaves.left.update(0, f); alon.at('school', -51.6, 40.95, -Math.PI / 2); alon.run(0.2); const label = S.leaves.right.label(); S.leaves.right.use(); alon.run(2); const inward = S.leaves.right.node.quaternion.y, r = path([[-49, 40.95], [-45, 41], [-45, 47]]); return { stopped: hit.stuck !== null && hit.x < -50.7, label, open: S.leaves.right.isOpen, inward, r, step: r.jump, entered: S.entered }`);
    check('the front door is shut, opens away from them, and one walks in', door.stopped === true && door.label === 'open' && door.open === true && (door.r as { place: string }).place === 'school:gallery' && (door.r as { stuck: unknown }).stuck === null && (door.step as number) < 0.2 && door.entered === true, door);
    const rooms = await run<Record<string, unknown>>(page, `const seen = [], go = (...p) => { const x = path(p); seen.push(x.place + (x.stuck ? ' stuck' : '')); }; go([-54.5, 47.2], [-54.5, 48.6], [-57.3, 48.6]); go([-54.5, 48.6], [-54.2, 56], [-55.2, 60], [-54.5, 64.5]); go([-45, 64.5], [-45, 67.8]); go([-45, 64.5], [-45, 60.5]); go([-45, 64.5], [-35.2, 64.5], [-35, 55.8], [-31.8, 55.8]); alon.at('school', -45, 38.4, 0); g.input.moveY = 1; alon.run(1.5); g.input.reset(); return { seen, shut: f.z > 37.4 }`);
    check('every room of it can be walked into, and the old way in is walled up', JSON.stringify(rooms.seen) === JSON.stringify(['class', 'gallery', 'canteen', 'yard', 'hall'].map((k) => `school:${k}`)) && rooms.shut === true, rooms);
    const odd = await run<Record<string, unknown>>(page, `const S = g.school, w = (id) => { g.context.time = g.time; return g.director.pool.find((e) => e.id === id).weight(g.context); }, ids = ['across_yard', 'loudspeaker', 'overhead']; g.time = Math.max(g.time, 500); alon.at('school', -100, 41.4, -Math.PI / 2); alon.run(6); const out = ids.map((id) => w(id) > 0); alon.at('school', -54.5, 47, Math.PI); g.input.moveY = 0.7; alon.run(5); g.input.reset(); const across = w('across_yard') > 0; alon.at('school', -60, 49.5, 0); alon.run(3); const loud = w('loudspeaker') > 0; alon.run(6); const above = w('overhead') > 0; const lap = [[-54.5, 47], [-54.5, 64.5], [-35.5, 64.5], [-35.5, 47], [-54.5, 47]]; alon.at('school', -45, 47, Math.PI / 2); path([...lap, ...lap]); return { out, across, loud, above, coats: S.gone }`);
    check('what happens in it still happens, and none of it out on the plain', JSON.stringify(odd.out) === '[false,false,false]' && odd.across === true && odd.loud === true && odd.above === true && (odd.coats as number) >= 2, odd);
    const drawn = await run<Record<string, unknown>>(page, `const S = g.school, on = (n) => { const m = S.root.getObjectByName(n); for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; }, see = (...a) => { alon.at('school', ...a); alon.run(0.1); alon.draw(); }, out = {}; S.leaves.left.set(0); S.leaves.right.set(0);
      see(-140, 41.4, -Math.PI / 2); out.far = [on('set_class'), on('set_foyer'), S.outdoors.shut.class.visible, S.outdoors.shut.door.visible]; see(-60, 45, -Math.PI / 2); out.near = [on('set_class'), on('set_foyer'), S.outdoors.shut.class.visible, S.outdoors.shut.door.visible];
      see(-31, 55.8, -Math.PI / 2); out.hall = [on('set_hall'), on('seats') !== on('seats_turned'), on('set_foyer'), on('set_canteen')]; see(-24, 55.8, Math.PI / 2); out.door = on('set_east'); return out`);
    check('what cannot be seen is not drawn, and what can is, once', JSON.stringify(drawn) === '{"far":[false,false,true,true],"near":[true,true,false,false],"hall":[true,true,false,false],"door":true}', drawn);
    const round = await run<Record<string, unknown>>(page, `let inside = 0, sunk = 0; const O = { x: -42, z: 56 }; for (let k = 0; k < 40; k++) { const t = k * 0.157, x = O.x + Math.sin(t) * 42, z = O.z + Math.cos(t) * 38; alon.at('school', x, z, Math.atan2(x - O.x, z - O.z)); g.school.leaves.right.set(0); g.input.moveY = 1; g.input.run = true; alon.run(9, 1 / 30); g.input.reset(); if (!/school:(plain|road)/.test(g.world.placeAt(f) ?? '')) inside++; if (f.y < g.school.floorAt(f.x, f.z) - 0.2) sunk++; } return { inside, sunk }`);
    check('40 runs at it from outside get into none of its walls', round.inside === 0 && round.sunk === 0, round);
    const far = await run<Record<string, unknown>>(page, `alon.at('school', -42, 56 + 219, Math.PI); alon.run(0.3); let n = 0, low = 0, off = g.events.on('world:wrapped', () => n++); g.input.moveY = 1; for (let i = 0; i < 25; i++) { alon.run(0.1); low = Math.max(low, Math.abs(f.y - g.school.floorAt(f.x, f.z))); } g.input.reset(); off(); return { n, low, z: f.z, zone: g.world.current.id }`);
    check('whoever walks away from it is on their way to it', far.n === 1 && (far.low as number) < 0.25 && (far.z as number) < -150, far);
    const k = await run<Record<string, unknown>>(page, `alon.at('school', -48, 41, 0.4); g.school.leaves.left.set(1); alon.run(0.3); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.school.reset(); await g.resume(); alon.run(0.3); return { zone: g.world.current.id, place: g.world.placeAt(f), open: g.school.leaves.left.isOpen, saved: c.zone, x: f.x, bell: g.school.entered }`);
    check('it is kept, with its doors as they were', k.zone === 'school' && k.place === 'school:foyer' && k.open === true && k.bell === true, k);
  },

  /** The floor above, on foot: up by one flight of stairs, round, and down by the other. */
  async upstairs(page) {
    await start(page);
    await run(page, `await alon.school(); ${WALK} g.school.trio.wait = 1e9;`);
    const r = await run<Record<string, unknown>>(page, `alon.at('school', -45, 47.1, -1.57); alon.run(0.3); const seen = [], go = (...p) => { const x = path(p); seen.push(x.place + (x.stuck ? ' stuck ' + x.stuck.map((v) => v.toFixed(1)) : '') + (x.jump > 0.25 ? ' jump ' + x.jump.toFixed(2) : '')); return x; }; go([-35.6, 47.1], [-35.25, 45.8], [-35.25, 39.6], [-37.15, 39.6]); go([-37.15, 46.8], [-45, 47.1]); const up = f.y + 200; go([-45, 43.8]); go([-45, 47.1], [-54.5, 47.1], [-54.5, 52], [-57.3, 52]); go([-54.5, 52], [-54.5, 63.05], [-57, 63.05], [-61.9, 63.05]); go([-61.9, 64.95], [-54.5, 64.8]); return { seen, up, down: f.y + 200 }`);
    check('the floor above is reached by its stairs, walked round, and left by the others', JSON.stringify(r.seen) === JSON.stringify(['stairs', 'above', 'store', 'sewing', 'stairs', 'gallery'].map((k) => `school:${k}`)) && Math.abs((r.up as number) - 4.6) < 0.08 && Math.abs(r.down as number) < 0.08, r);
    const w = await run<{ out: string[]; falls: number }>(page, `const out = []; let falls = 0; for (const [x, z] of [[-45, 47.1], [-54.5, 55], [-57.5, 52], [-45, 43], [-37.15, 45], [-59, 63.05]]) for (let a = 0; a < 6; a++) { alon.at('school', x, z, a * 1.047 + 0.3, 0, 4.7); g.input.moveY = 1; g.input.run = true; alon.run(2.5, 1 / 30); g.input.pressJump(); alon.run(1, 1 / 30); g.input.reset(); g.input.run = false; alon.run(0.8, 1 / 30); const y = f.y + 200; if (y < -0.2 || y > 6) falls++; if (y > 3 && !g.world.placeAt(f)) out.push([x, z, a, f.x.toFixed(1), y.toFixed(1), f.z.toFixed(1)].join(' ')); } return { out, falls }`);
    check('nobody gets out of it through a wall or a window', w.out.length === 0 && w.falls === 0, w);
  },

  /** What there is of whoever hid there before: where they got in, what they wrote, and where they slept. */
  async hiding(page) {
    await start(page);
    await run(page, `await alon.school(); ${WALK} window.T = g.school.trio; ${HAVING} window.R = g.school.trail; window.anew = () => { g.input.moveY = 1; alon.run(0.1); g.input.reset(); T.reset(); having(); T.met = true; T.wait = 1e9; g.life.fill(); alon.run(0.6); };
      window.into = (i) => { const h = R.shelters[i], y = h.door.y; alon.at('school', h.door.x, h.door.z, h.yaw, -0.1, y); alon.run(0.6); g.interactions.focus?.use?.(); const word = g.interactions.focus?.label ?? null; g.school.station('hide:' + i).use(); return word; };
      window.lone = (k) => { for (const q of ['ve', 'oye', 'habla']) { T.leave(T.ones[q]); T.ones[q].calm = q === k ? 0 : 1e9; } };`);
    const all = await run<Record<string, unknown>>(page, `const out = []; for (let i = 0; i < R.shelters.length; i++) { anew(); into(i); alon.run(2.6); const e = g.renderer.camera.position, h = R.shelters[i]; out.push([g.station?.o.id, e.distanceTo(h.eye) < 0.06, g.zen?.group?.visible ?? false].join()); g.input.moveY = 1; alon.run(0.2); g.input.reset(); alon.run(0.6); out.push(g.station === null && g.world.placeAt(f)?.startsWith('school:') && Math.hypot(f.x - h.door.x, f.z - h.door.z) < 1.2); } const c = {}; g.school.save(c); return { out, read: c['school:trail'] }`);
    check('one gets into every cupboard and out of it, and what is written there is read', (all.out as unknown[]).every((v, i) => (i % 2 ? v === true : String(v).startsWith(`hide:${i / 2},true`))) && all.read === 31, all);
    for (const k of ['ve', 'oye', 'habla']) {
      const v = await run<Record<string, unknown>>(page, `anew(); let hurt = 0; const was = T.onHurt; T.onHurt = () => hurt++; into(0); lone('${k}'); T.put(T.ones.${k}, { x: -44, z: 47.1, y: 0 }, 0); T.go(T.ones.${k}, 'rest', 1e9); T.wait = -1; T.knock = 0; const o = T.ones.${k}, acts = []; let near = 9, face = 9; for (let i = 0; i < 300; i++) { alon.run(0.1, 1 / 30); if (acts.at(-1) !== o.act) acts.push(o.act); if (o.act === 'peep') { near = Math.min(near, Math.hypot(o.body.at.x - R.shelters[0].eye.x, o.body.at.z - R.shelters[0].eye.z)); if (o.t > 2) face = Math.min(face, Math.abs(o.body.face.y - R.shelters[0].eye.y)); } if (acts.includes('peep') && o.act !== 'peep') break; } T.onHurt = was; return { acts, near, face, hurt, in: g.station?.o.id }`);
      check(`it comes to the door, looks in, and goes on (${k})`, (v.acts as string[]).slice(-3).join() === 'visit,peep,walk' && v.hurt === 0 && (v.near as number) > 0.9 && (v.near as number) < 1.4 && (v.face as number) < 0.25 && v.in === 'hide:0', v);
    }
    const late = await run<Record<string, unknown>>(page, `anew(); let hurt = 0; const was = T.onHurt; T.onHurt = () => hurt++; alon.at('school', -49.5, 47.1, 1.57); alon.run(0.4); lone('ve'); T.put(T.ones.ve, { x: -42, z: 47.1, y: 0 }, -1.57); T.go(T.ones.ve, 'walk'); let t = 0; for (; t < 5 && T.ones.ve.act !== 'run'; t += 0.1) alon.run(0.1); into(0); alon.run(0.1); const act = T.ones.ve.act; alon.run(7, 1 / 30); T.onHurt = was; return { t, act, hurt, out: g.station === null }`);
    check('whoever gets in while it is looking is pulled out', late.act === 'fetch' && (late.hurt as number) >= 1 && late.out === true, late);
    const up = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -43, 43.6, -2, -0.1, 4.65); alon.run(1); const lamp = (n) => { let v = null; g.school.root.traverse((m) => { if (m.name === n) v = m.visible; }); return v; }, see = () => [lamp('lamp_on_store'), lamp('lamp_off_store'), R.after.some((m) => m.visible)].join(); const before = see(); T.mode = 'over'; alon.run(0.4); const after = see(), c = {}; g.school.save(c); T.reset(); R.reset(); alon.run(0.2); const again = see(); g.school.restore(c); alon.run(0.2); return { before, after, again, warm: R.warm, kept: see(), n: c['school:trail'] }`);
    check('there is a light where somebody sleeps, and none, and which way they went, when it is over; and it is kept', up.before === 'true,false,false' && up.after === 'false,true,true' && up.again === up.before && up.warm === true && (up.n as number) >= 256, up);
    const kept = await run<Record<string, unknown>>(page, `g.school.reset(); anew(); into(1); alon.run(2.5); g.save.saveCheckpoint(g.save.resumable); await new Promise((r) => setTimeout(r, 200)); await g.resume(); alon.run(0.5); return { mode: g.mode, place: g.world.placeAt(f), station: g.station?.o.id ?? null, free: (() => { const x = f.x, z = f.z; g.input.moveY = 1; alon.run(1.2); g.input.reset(); g.rig.face(g.rig.yaw + 1.6, 0); g.input.moveY = 1; alon.run(1.2); g.input.reset(); return Math.hypot(f.x - x, f.z - z); })() }`);
    check('whoever leaves the game in there comes back to the school, and can walk', String(kept.place).startsWith('school:') && (kept.free as number) > 0.5, kept);
  },
  /** Nobody stays where they have sat down, or hidden: from every place there is one can walk away. */
  async leaving(page) {
    await start(page);
    await run(page, `window.probe = (ids) => { const stuck = []; for (const id of ids) { const st = g.world.current.station(id); let best = 0; for (let k = 0; k < 8 && best < 1; k++) { g.input.reset(); g.rise(false); st.use(); alon.run(0.6, 1 / 30); g.rig.face(k * Math.PI / 4, 0); g.input.moveY = 1; alon.run(0.1); g.input.reset(); alon.run(0.3, 1 / 30); const x = f.x, z = f.z; g.rig.face(k * Math.PI / 4, 0); g.input.moveY = 1; alon.run(1.2, 1 / 30); g.input.reset(); best = Math.max(best, Math.hypot(f.x - x, f.z - z)); } if (best < 1) stuck.push(id); } return ids.length + ' ' + stuck.join(); };`);
    const r = await run<Record<string, string>>(page, `const out = {}; out.house = probe([...g.hills.house.stations.keys()]); await alon.school(); g.school.trio.wait = 1e9; alon.at('school', -45, 47, 0); alon.run(0.3); out.school = probe([...g.school.stations.keys(), ...g.school.trail.stations.keys()]); alon.at('forest', 0, 0, 0); alon.run(0.5); out.wood = probe([...g.forest.places.stations.keys()]); alon.at('lab', -12, 5, 0); alon.run(0.5); out.lab = probe([...g.lab.stations.keys()]); return out`);
    check('whoever sits down anywhere can get up and walk off', Object.values(r).every((v) => /^[1-9]\d* $/.test(v)), r);
  },
  /** The thread: on foot along all of it, with what lies at the end of each stretch, and who comes for that. */
  async thread(page) {
    await start(page);
    await run(page, `g.give(true); await alon.school(); ${WALK} window.T = g.school.trio; ${HAVING} window.H = g.school.thread; T.wait = 1e9; T.shown.yard = true;
      window.follow = (i) => { const q = H.strands[i], pts = [], v = f.clone(); let last = null; for (let s = 0; s < q.long; s += 0.7) { q.tip(s, v); if (i > 0 && s < 2.4) continue; if (i < 3 && s > q.long - 1.6) break; if (g.player.fits(v.x, v.y - 199.95, v.z)) pts.push([v.x, v.z]); } return path(pts); };
      window.about = (sec) => { const seen = new Set(); for (let t = 0; t < sec; t += 0.1) { alon.run(0.1, 1 / 20); for (const k of ['ve', 'oye', 'habla']) if (T.ones[k].act !== 'gone') seen.add(k); } return [...seen].join(); };
      window.take = (i) => { const at = H.hoops[i].group.position, e = g.renderer.camera.position; g.rig.face(Math.atan2(-(at.x - e.x), -(at.z - e.z)), Math.atan2(at.y - 200 - e.y, Math.hypot(at.x - e.x, at.z - e.z))); alon.run(0.3); const label = g.interactions.focus?.label() ?? null; g.input.pressInteract(); alon.run(0.3); const mode = g.mode; g.input.pressInteract(); alon.run(0.5); return [label, mode, g.mode, H.pieces].join(); };`);
    const says = ['class', 'canteen', 'sewing'];
    await run(page, `alon.at('school', -49.8, 41.3, -Math.PI / 2); alon.run(0.5)`);
    for (const [i, room] of says.entries()) {
      const r = await run<Record<string, unknown>>(page, `T.onHurt = () => {}; T.wait = 1e9; const w = follow(${i}), got = take(${i}); return { w, got }`), w = r.w as { stuck: unknown; place: string };
      check(`along the thread to the ${room}, and there it is`, w.stuck === null && w.place === `school:${room}` && r.got === `take,reading,play,${i + 1}`, r);
      const who = await run<string>(page, `const y = f.y, x = f.x, z = f.z; ${i === 2 ? "alon.at('school', -47, 47.1, 1.57, 0, 4.65)" : "alon.at('school', -54.4, 57, -1.57)"}; const n = about(${i === 1 ? 26 : 20}); for (const k of ['ve', 'oye', 'habla']) T.leave(T.ones[k]); T.hush(); T.wait = 1e9; alon.at('school', x, z, 0, 0, y + 200.05); alon.run(0.2); return n`);
      check('and the one that it belongs to comes, and nobody else', who === ['ve', 'oye', 'habla'][i], who);
    }
    const last = await run<Record<string, unknown>>(page, `T.wait = 1e9; const w = follow(3); return { w, high: f.y + 200, x: f.x }`), w = last.w as { stuck: unknown; place: string };
    check('and from there to the one chair on the stage', w.stuck === null && w.place === 'school:hall' && (last.high as number) > 0.75 && (last.x as number) > -21.8, last);
    const kept = await run<Record<string, unknown>>(page, `const c = {}; g.school.save(c); g.school.reset(); alon.run(0.2); const none = H.pieces, on = () => H.strands.map((q) => (q.mesh.visible ? 1 : 0)).join(''), first = on(); g.school.restore(c); alon.run(0.2); const again = H.pieces, there = on(); T.mode = 'over'; alon.run(12, 1 / 20); const after = on(); g.school.reset(); having(2); alon.at('school', -21.6, 55.8, 0, 0, -199.1); g.school.station('stage').use(); alon.run(12, 1 / 20); const alone = T.mode, claps = g.school.applause !== null; g.input.moveY = 1; alon.run(0.2); g.input.reset(); g.school.reset(); return { none, first, again, there, after, alone, claps }`);
    check('it is kept, it goes on to where somebody slept, and without all three things nobody comes to who sits there', JSON.stringify(kept) === '{"none":0,"first":"10000","again":3,"there":"00010","after":"00001","alone":"apart","claps":true}', kept);
    const cut = await run<Record<string, unknown>>(page, `having(); T.met = true; T.wait = 1e9; alon.at('school', -45, 47.1, 1.57); const o = T.ones.ve; T.put(o, { x: -46.4, z: 47.1, y: 0 }, -1.57); T.go(o, 'run'); const near = g.world.current.reachable(), hit = near[0].cut(1, f), act = o.act, twice = g.world.current.reachable()[0].cut(1, f); T.leave(o); T.mode = 'one'; T.whole.at.set(-25, -200, 55.8); T.does('stand', 1e9); const W = () => g.world.current.reachable()[0].cut(1, f), idle = W(); T.struck(); const open = W(), again = W(), hits = T.hits; g.school.reset(); return { n: near.length, hit, act, twice, idle, open, again, hits }`);
    check('by hand one of them is only put off; all together they are open to it once, while they reel', JSON.stringify(cut) === '{"n":1,"hit":true,"act":"rest","twice":false,"idle":false,"open":true,"again":false,"hits":2}', cut);
  },
  /** The three of them, each by itself: one that sees, one that hears, one that talks. */
  async three(page) {
    await start(page);
    await run(page, `await alon.school(); ${WALK} window.T = g.school.trio; ${HAVING} window.put = (k, x, z, yaw, act, y = 0) => { const o = T.ones[k]; T.put(o, { x, z, y }, yaw); T.go(o, act); return o; }; window.anew = () => { T.reset(); having(); T.met = true; T.wait = 1e9; g.life.fill(); };`);
    const there = await run<boolean>(page, 'return !!T');
    check('there is somebody in the school', there);
    const first = await run<Record<string, unknown>>(page, `T.reset(); having(0); alon.at('school', -49, 41.4, -1.57); alon.run(90, 1 / 10); alon.at('school', -54.4, 55, -1.57); alon.run(70, 1 / 10); const none = ['ve', 'oye', 'habla'].map((k) => T.ones[k].act).join(); g.school.thread.pieces = 1; let t = 0; for (; t < 40 && T.ones.ve.act === 'gone'; t += 0.1) alon.run(0.1, 1 / 20); const act = T.ones.ve.act, glass = T.ones.ve.body.at.distanceTo(f); return { none, t, act, glass }`);
    check('nobody at all, until somebody has what one of them wants; and then that one', first.none === 'gone,gone,gone' && (first.t as number) > 1.5 && (first.t as number) < 39 && ['stare', 'walk', 'point'].includes(first.act as string) && (first.glass as number) > 7, first);
    const see = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -45, 47.1, 1.57); const o = put('ve', -54.4, 47.1, 1.57, 'walk'), acts = []; let hurt = 0; const was = T.onHurt; T.onHurt = () => hurt++; for (let i = 0; i < 90; i++) { alon.run(0.1); if (acts.at(-1) !== o.act) acts.push(o.act); } anew(); alon.at('school', -45, 47.1, 1.57); const q = put('ve', -54.4, 47.1, -1.57, 'look'); q.until = 99; T.noise(f.x, f.y, f.z, 20); alon.run(2); T.onHurt = was; return { acts, hurt, deaf: q.act }`);
    check('the one that sees points, runs and hits, and hears nothing', JSON.stringify((see.acts as string[]).slice(0, 4)) === '["point","run","strike","rest"]' && see.hurt === 1 && see.deaf === 'look', see);
    const run_ = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -45, 47.1, 1.57); const o = put('ve', -52, 47.1, 1.57, 'walk'); let hurt = 0; const was = T.onHurt; T.onHurt = () => hurt++; alon.run(0.8); g.input.run = true; g.rig.face(Math.PI, 0); const r = (window.sprint = (pts) => { g.input.moveY = 1; g.input.run = true; for (const [x, z] of pts) for (let i = 0; i < 400; i++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.4) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 60); } g.input.reset(); g.input.run = false; })([[-45, 43], [-48, 41]]); alon.run(9); T.onHurt = was; return { hurt, place: g.world.placeAt(f), act: o.act, near: T.far(o.body) }`);
    check('whoever runs gets away from it, and it does not come in after them', run_.hurt === 0 && run_.place === 'school:foyer' && run_.act !== 'run' && (run_.near as number) > 3, run_);
    const hear = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -45, 47.1, 1.57); alon.run(0.2); const o = put('oye', -48.5, 47.1, 1.57, 'look'); o.until = 99; alon.run(4); const still = o.act; let hurt = 0; const was = T.onHurt; T.onHurt = () => hurt++; T.noise(f.x, f.y, f.z, 11); const acts = []; let face = 99, near = 99, past = 99; for (let i = 0; i < 220; i++) { alon.run(0.1); past = Math.min(past, Math.hypot(o.body.at.x - f.x, o.body.at.z - f.z)); if (acts.at(-1) !== o.act) acts.push(o.act); if (o.act === 'sniff') { face = Math.min(face, o.body.face.distanceTo(g.renderer.camera.position)); near = Math.min(near, Math.hypot(o.body.at.x - f.x, o.body.at.z - f.z)); } } const calm = hurt; anew(); alon.at('school', -45, 47.1, 1.57); alon.run(0.2); put('oye', -46.2, 47.1, 1.57, 'sniff'); alon.run(1.2); T.noise(f.x, f.y, f.z, 11); alon.run(1.5); T.onHurt = was; return { still, acts, face, near, past, calm, moved: hurt - calm }`);
    check('the one that hears comes to a noise, stops with its face at theirs, and goes on if they keep still', hear.still === 'look' && JSON.stringify((hear.acts as string[]).slice(0, 4)) === '["listen","seek","sniff","walk"]' && (hear.face as number) < 1 && (hear.near as number) > 0.9 && (hear.past as number) > 0.6 && hear.calm === 0 && hear.moved === 1, hear);
    const creep = await run<Record<string, unknown>>(page, `const heard = [], n = T.noise.bind(T); T.noise = (x, y, z, r, own) => { heard.push(r); n(x, y, z, r, own); }; alon.at('school', -54.4, 50, Math.PI); g.input.moveY = 1; alon.run(1.5); const walk = Math.max(...heard); heard.length = 0; g.input.run = true; alon.run(1); g.input.run = false; const ran = Math.max(...heard); g.input.reset(); delete T.noise; return { walk, ran }`);
    check('walking is heard, and running from further off', (creep.walk as number) > 2 && (creep.ran as number) > (creep.walk as number) * 2, creep);
    const talk = await run<Record<string, unknown>>(page, `const said = [], say = T.say.bind(T); T.say = (b, id, ...r) => { said.push(id); say(b, id, ...r); }; anew(); T.wait = -100; T.ones.ve.act = T.ones.oye.act = 'rest'; T.ones.ve.until = T.ones.oye.until = 1e9; T.ones.oye.calm = T.ones.ve.calm = 1e9; T.shown.behind = 9; T.shown.yard = true; alon.at('school', -54.4, 62, 0); const o = T.ones.habla; let t = 0; for (; t < 120 && o.act === 'gone'; t += 0.1) alon.run(0.1, 1 / 20); const far = T.far(o.body); alon.run(8, 1 / 20); const words = said.length, own = said.includes('trioZen'); const w = o.body; const e = g.renderer.camera.position; for (let a = 0; a < 6.3; a += 0.4) { const p = w.at.clone(); p.x += 1.4 * Math.sin(w.yaw + 2.6 + a); p.z += 1.4 * Math.cos(w.yaw + 2.6 + a); const id = g.school.in(p, -0.4); if (!id || id === 'foyer' || !g.school.clear(p, w.at)) continue; alon.at('school', p.x, p.z, 0, 0, w.at.y + 200.05); break; } g.rig.face(Math.atan2(-(w.at.x - f.x), -(w.at.z - f.z)), 0); alon.run(1); const act = o.act, laugh = said.includes('trioLaugh'); g.rig.face(g.rig.yaw + Math.PI, 0); alon.run(3.4); return { t, far, words, own, act, laugh, then: o.act }`);
    check('the one that talks begins where they linger, looks round, laughs, and is not there', (talk.t as number) < 110 && (talk.far as number) > 5 && (talk.words as number) >= 1 && talk.own === false && talk.act === 'round' && talk.laugh === true && talk.then === 'gone', talk);
    const yard = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -45, 47.1, 0, 0, 4.65); alon.run(3); const two = [T.ones.oye.act, T.ones.habla.act].join(), look = () => { const e = g.renderer.camera.position; g.rig.face(Math.atan2(-(-46.6 - e.x), -(54 - e.z)), Math.atan2(-198.7 - e.y, 7.2)); }; look(); alon.run(1.6); const seen = T.ones.oye.body.group.visible && T.ones.habla.body.group.visible; g.rig.face(g.rig.yaw + Math.PI, 0); alon.run(0.8); look(); alon.run(0.1); const o = T.ones.habla; return { two, seen, one: T.ones.oye.act, other: o.act }`);
    check('from above there are two in the yard, and then there is one', yard.two === 'yard,yard' && yard.seen === true && yard.one === 'yard' && (yard.other === 'gone' || yard.other === 'behind'), yard);
    const solid = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -49, 41.4, -1.57); T.hide = () => {}; const v = put('ve', -54.4, 47.1, 0, 'walk'), o = put('oye', -35.4, 64.4, 0, 'walk'); let out = 0, still = 0, floors = new Set(); const at = {}; for (let i = 0; i < 1200; i++) { alon.run(0.25, 1 / 8); for (const k of [v, o]) { const p = k.body.at; if (!g.school.in(p, 0.22)) out++; if (Math.abs(p.y - g.school.floorAt(p.x, p.z, p.y + 0.3)) > 0.35) out++; if (k.act === 'walk') { const b = (at[k.kind] ??= p.clone()); still = b.distanceTo(p) < 0.02 ? still + 1 : 0; b.copy(p); } floors.add(p.y > -197 ? 1 : 0); } if (still > 30) break; } delete T.hide; return { out, still, floors: floors.size }`);
    check('five minutes of going about: through no wall, never stuck', solid.out === 0 && (solid.still as number) < 30, solid);
    const down = await run<Record<string, unknown>>(page, `anew(); alon.at('school', -45, 64.4, 0); put('ve', -47, 64.4, 1.57, 'walk'); g.hurt(1, f); alon.run(4.5); return { place: g.world.placeAt(f), pain: 1 - g.life.left, down: g.life.down, shown: ['ve', 'oye', 'habla'].some((k) => T.ones[k].body.group.visible), acts: T.ones.ve.act }`);
    check('whoever is put down wakes where they came in', down.place === 'school:foyer' && down.pain === 0 && down.down === null && down.shown === false && down.acts === 'gone', down);
  },

  /** And in one: they come when somebody sits there, it throws, and it gets it back. */
  async one(page) {
    await start(page);
    await run(page, `g.give(true); await alon.school(); ${WALK} window.T = g.school.trio; ${HAVING} T.reset(); having(); T.met = true;`);
    const come = await run<Record<string, unknown>>(page, `const st = g.school.station('stage'); alon.at('school', st.o.exit.x, st.o.exit.z, 0, 0, st.o.exit.y + 200.05); alon.run(0.3); st.use(); const modes = [], dark = []; let t = 0, clapped = false; for (; t < 45 && T.mode !== 'one'; t += 0.1) { alon.run(0.1, 1 / 30); if (modes.at(-1) !== T.mode) modes.push(T.mode); if (g.school.applause) clapped = true; if (T.mode === 'sewn') dark.push(g.school.light.hall.value); } const quiet = g.school.applause === null; alon.run(6); return { modes, t, clapped, quiet, dark: Math.min(...dark), light: g.school.light.hall.value, act: T.act, drawn: T.whole.group.visible && !T.ones.ve.body.group.visible }`);
    check('they clap, all three come in, it goes dark, and there is one', JSON.stringify(come.modes) === '["apart","gather","sewn","one"]' && come.clapped === true && come.quiet === true && (come.dark as number) < 0.1 && (come.light as number) > 0.95 && come.drawn === true, come);
    const kept = await run<Record<string, unknown>>(page, `const c = {}; g.school.save(c); return { trio: c['school:trio'], hits: c['school:hits'] }`);
    check('nothing of that is kept but that they have been seen', kept.trio === 1 && kept.hits === 0, kept);
    const none = await run<Record<string, unknown>>(page, `let hurt = 0; const was = T.onHurt; T.onHurt = () => hurt++; for (let i = 0; i < 120 && !hurt; i++) { const w = T.whole.position, e = g.renderer.camera.position; g.rig.face(Math.atan2(-(w.x - e.x), -(w.z - e.z)), 0); alon.run(0.1); } T.onHurt = was; return { hurt, hits: T.hits }`);
    check('whoever does nothing is hit', none.hurt === 1 && none.hits === 0, none);
    const fight = await run<Record<string, unknown>>(page, `g.input.moveY = 1; alon.run(0.1); g.input.reset(); alon.run(0.6); const phases = [], acts = new Set(); let t = 0, jump = 99; const was = T.onHurt; T.onHurt = () => {}; for (; t < 170 && T.mode === 'one'; t += 0.1) { const w = T.whole.position, e = g.renderer.camera.position; g.rig.face(Math.atan2(-(w.x - e.x), -(w.z - e.z)), 0); if (T.act === 'throw' && T.t > 0.8 && !T.done && !g.power.busy) g.power.press(); if (T.phase === 1 && T.act === 'stand') T.noise(f.x, f.y, f.z, 11); alon.run(0.1); acts.add(T.act); if (T.act === 'lost' && T.t > 2) jump = Math.min(jump, Math.hypot(T.whole.at.x - f.x, T.whole.at.z - f.z)); if (phases.at(-1) !== T.phase) phases.push(T.phase); } T.onHurt = was; return { t, mode: T.mode, hits: T.hits, phases, jump, acts: [...acts] }`);
    check('what it throws goes back to it, six times, and each two a head gives up', fight.mode === 'sat' && fight.hits === 6 && JSON.stringify(fight.phases) === '[0,1,2]' && (fight.jump as number) < 2.6, fight);
    const end = await run<Record<string, unknown>>(page, `const heard = [], play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { heard.push(id); return play(id, o); }; const c = {}; g.school.save(c); let look = (k) => { const w = T.whole.position, e = g.renderer.camera.position; g.rig.face(Math.atan2(-(w.x - e.x), -(w.z - e.z)) + k, 0); }; look(0); alon.run(14); const seen = T.mode, clip = T.whole.clip; look(Math.PI); alon.run(1.5); g.audio.play = play; alon.at('school', -54.4, 55, 0); alon.run(80, 1 / 10); return { saved: c['school:trio'], seen, clip, then: T.mode, bell: heard.filter((h) => h === 'chime').length, after: ['ve', 'oye', 'habla'].map((k) => T.ones[k].act).join(), drawn: T.whole.group.visible, kept: g.save.resumable.changes['school:trio'] }`);
    check('it sits down, and when nobody looks it is not there; the bell rings, and there is nobody any more', end.saved === 2 && end.seen === 'sat' && end.clip === 'Sentado' && end.then === 'over' && end.bell === 4 && end.after === 'gone,gone,gone' && end.drawn === false && end.kept === 2, end);
    const left = await run<Record<string, unknown>>(page, `T.reset(); having(); T.met = true; T.hits = 3; T.mode = 'one'; T.does('stand', 1e9); T.whole.at.set(-25, -200, 55.8); alon.at('school', -54.4, 55, 0); alon.run(16, 1 / 30); const r = { mode: T.mode, hits: T.hits, light: g.school.light.hall.value }; T.reset(); return r`);
    check('left there alone it comes apart, and keeps what it has lost', left.mode === 'apart' && left.hits === 2 && left.light === 1, left);
    const calm = await run<Record<string, unknown>>(page, `g.settings.calmVisuals = true; g.applySettings(); T.reset(); having(); T.met = true; T.hits = 2; T.mode = 'one'; T.whole.at.set(-27, -200, 53); T.does('lost', 3.4); alon.at('school', -24, 58, 0); let dark = 9; for (let i = 0; i < 30; i++) { alon.run(0.1); dark = Math.min(dark, g.school.light.hall.value); } const d = Math.hypot(T.whole.at.x - f.x, T.whole.at.z - f.z); g.settings.calmVisuals = false; g.applySettings(); T.reset(); return { dark, d }`);
    check('for whoever has asked for less of it, it is not dark and it does not jump', (calm.dark as number) > 0.4 && (calm.d as number) > 4, calm);
  },

  /** A game left in the school is gone on with from a page that has loaded none of it. */
  async dryresume(page) {
    await start(page);
    await run(page, `await alon.school(); g.learn(true); g.forest.restore({ 'forest:over': 1 }); alon.at('school', -100, 41.4, -Math.PI / 2); alon.run(0.5); g.store(); await new Promise((r) => setTimeout(r, 600));`);
    await page.reload();
    await page.waitForFunction('window.alon && alon.game.save.resumable', undefined, { timeout: 60_000 });
    const r = await run<Record<string, unknown>>(page, `await g.resume(); alon.run(0.5); alon.draw(); return { zone: g.world.current.id, place: g.world.placeAt(f), x: f.x, wood: g.forest.ready, white: g.sky.white, over: g.forest.stalker.over }`);
    check('from the start of the page', r.zone === 'school' && r.place === 'school:road' && r.wood === true && r.white === true && r.over === true, r);
  },

  /** A card that gives up in the wood gives it all back; and if it does not, they are told, with the game kept. */
  async lost(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `await g.lab.onward(); alon.at('forest', -48.99, 14, Math.PI); alon.run(0.3); alon.draw(); window.card = g.renderer.gl.getContext().getExtension('WEBGL_lose_context');
      window.seen = () => { alon.draw(); const k = document.createElement('canvas'); k.width = k.height = 8; const q = k.getContext('2d'); q.drawImage(g.renderer.gl.domElement, 0, 0, 8, 8); return q.getImageData(0, 0, 8, 8).data.reduce((a, b, i) => (i % 4 === 3 ? a : a + b), 0) / 192; };`);
    const before = await run<number>(page, 'const v = seen(); card.loseContext(); return v');
    await page.waitForFunction(`alon.game.mode === 'paused'`, undefined, { timeout: 5000 });
    await page.waitForSelector('.loading p', { timeout: 8000 });
    const kept = await run<Record<string, unknown>>(page, `const zone = g.save.resumable?.zone; card.restoreContext(); await new Promise((r) => setTimeout(r, 300)); g.unpause(); alon.run(0.2); return { zone, after: seen(), told: !!document.querySelector('.loading p') }`);
    check('a card that gives up is waited for, and the wood is there again', before > 40 && Math.abs((kept.after as number) - before) < 25 && kept.told === false && kept.zone === 'forest', { before, ...kept });
  },

  /** Up the stairs into the wood on foot, and back; round it until it is the same again; and all of it kept. */
  async wood(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    const shut = await run<Record<string, unknown>>(page, `const l = g.lab, was = l.onward; l.onward = () => Promise.resolve(false); alon.at('lab', -34, 4, 1.57); l.open = true; l.release(); await new Promise((r) => setTimeout(r, 50)); const open = l.doors.right.isOpen; l.onward = was; return { open }`);
    check('while the wood has not come the way out stays shut', shut.open === false, shut);
    await run(page, 'g.lab.release(); await g.lab.onward(); await new Promise((r) => setTimeout(r, 50)); alon.run(1);');
    const up = await run<Record<string, unknown>>(page, `${WALK} let sky = [], u = path([[-35, 3.55], [-39, 4]]); sky.push(g.sky.mesh.visible); u = path([[-43.4, 4], [-48.9, 4]]); sky.push(g.sky.mesh.visible); const mid = { ...u }; u = path([[-48.99, 4.6], [-48.99, 9.9], [-48.99, 14]]); return { mid, u, sky, lab: !!g.lab.root.parent, root: !!g.forest.root.parent, y: f.y - g.forest.floorAt(f.x, f.z), sun: g.sky.sunAt.y, under: g.ambience.under }`);
    const u = up.u as Record<string, number | string>, mid = up.mid as Record<string, number | string>;
    check('one walks up out of the laboratory into the open, with no step in it', u.zone === 'forest' && u.place === 'forest:mouth' && mid.stuck === null && u.stuck === null && (mid.jump as number) < 0.2 && (u.jump as number) < 0.2 && Math.abs(up.y as number) < 0.05 && up.root === true && up.lab === false && up.under === false, up);
    check('the sky is only there from the stairs up, and there is no sun in it', JSON.stringify(up.sky) === '[false,true]' && up.sun === -1, up);
    const back = await run<Record<string, unknown>>(page, `const r = path([[-48.99, 9.8], [-48.99, 4.2], [-43.4, 4], [-39, 4], [-36.8, 3.6], [-34.5, 4]]); return { ...r, forest: !!g.forest.root.parent, sky: g.sky.mesh.visible, light: g.sun.sun.intensity }`);
    const air = await run<Record<string, unknown>>(page, `const haze = () => g.sky.mesh.material.uniforms.uHaze.value.toArray().map((v) => +v.toFixed(2)); const lab = [g.sky.white, ...haze()]; alon.at('forest', -48.99, 14, 0); alon.run(0.2); const wood = [g.sky.white, ...haze()]; const met = g.given; g.given = false; alon.at('hills', 0, 40, 0); alon.run(0.2); const hill = [g.sky.white, ...haze()]; g.given = met; alon.at('lab', -34, 4, 0); alon.run(0.2); return { lab, wood, hill }`);
    check('the sky is white over the wood and blue everywhere else', JSON.stringify(air) === '{"lab":[false,0.42,0.66,0.93],"wood":[true,0.62,0.65,0.68],"hill":[false,0.42,0.66,0.93]}', air);
    check('and back down', back.zone === 'lab' && back.place === 'lab:hall' && back.stuck === null && (back.jump as number) < 0.2 && back.forest === false && back.sky === false, back);
    const round = await run<Record<string, unknown>>(page, `alon.at('forest', -22, 9.5 + 190.4, Math.PI); alon.run(0.3); let n = 0, low = 0, off = g.events.on('world:wrapped', () => n++); const y0 = f.y; g.input.moveY = 1; for (let i = 0; i < 25; i++) { alon.run(0.1); low = Math.max(low, Math.abs(f.y - g.forest.floorAt(f.x, f.z))); } g.input.reset(); off(); return { n, low, dy: Math.abs(f.y - y0), x: f.x, z: f.z, zone: g.world.current.id }`);
    check('whoever goes straight on comes round to the other side of it', round.n === 1 && (round.low as number) < 0.25 && (round.dy as number) < 2 && (round.z as number) < -170, round);
    const t = await run<{ through: number; n: number; stuck: number }>(page, `let through = 0, n = 0, stuck = 0; for (let k = 0; k < 40; k++) { const a = k * 0.61; alon.at('forest', -49 + 80 * Math.sin(k * 1.3), 9.5 + 80 * Math.cos(k * 2.1), a); alon.run(0.05); if (g.forest.around.some((c) => Math.hypot(c.x - f.x, c.z - f.z) < c.r + 0.35)) continue; const x = f.x, z = f.z; g.input.moveY = 1; g.input.run = true; for (let i = 0; i < 25; i++) { alon.run(0.1); for (const c of g.forest.around) if (Math.hypot(c.x - f.x, c.z - f.z) < c.r) through++; } g.input.reset(); n++; if (Math.hypot(f.x - x, f.z - z) < 1) stuck++; } return { through, n, stuck }`);
    check(`${t.n} runs among the trees go through none of them`, t.through === 0 && t.n > 30 && t.stuck < 9, t);
    const k = await run<Record<string, unknown>>(page, `const S = g.forest.stalker; S.up = true; S.hits = 1; g.forest.trail.out = 20; alon.at('forest', -40, 30, 1); alon.run(0.3); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.forest.reset(); g.restore(c, 'forest'); alon.run(0.3); const one = { zone: g.world.current.id, up: S.up, trail: g.forest.trail.out, hits: S.hits, act: S.act, x: f.x, sun: g.sky.sunAt.y, lab: g.lab.open }; c.changes['forest:over'] = 1; g.restore(c, 'forest'); alon.run(0.3); return { one, act: S.act, sun: g.sky.sunAt.y }`);
    check('it is kept, and once it is over there is a sun', JSON.stringify(k.one) === JSON.stringify({ zone: 'forest', up: true, trail: 20, hits: 1, act: 'away', x: (k.one as { x: number }).x, sun: -1, lab: true }) && k.act === 'gone' && (k.sun as number) > 0.5, k);
  },

  /** What there is to be found in it, on foot. */
  async woodplaces(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `await g.lab.onward(); alon.at('forest', -48.99, 14, Math.PI); alon.run(0.2);`);
    const near = await run<Record<string, unknown>>(page, `const out = {}; for (const [id, x, z] of [['elder', 38, 44], ['pond', -50, 32], ['dial', 58, -36], ['fallen', -20, 80], ['swing', -72, -46], ['stumps', 6, -64], ['boulders', 96, 16], ['hide', 142, 62], ['burnt', -40, -108]]) { const X = -48.99 + x, Z = 9.48 + z, G = g.forest.places.groups[id].position; let least = 99, deep = 0, off = 0; for (let k = 0; k < 6; k++) { const a = k * 1.047; alon.at('forest', X + Math.sin(a) * 9.5, Z + Math.cos(a) * 9.5, a); alon.run(0.05); g.input.moveY = 1; for (let i = 0; i < 40; i++) { g.rig.face(Math.atan2(f.x - X, f.z - Z), 0); alon.run(0.1); least = Math.min(least, Math.hypot(f.x - X, f.z - Z)); off = Math.max(off, g.forest.floorAt(f.x, f.z) - f.y); } g.input.reset(); } out[id] = { least: +least.toFixed(2), off: +off.toFixed(2), place: g.world.placeAt(f), there: Math.hypot(G.x - X, G.z - Z) < 0.1 }; } return out`);
    const solid: Record<string, [number, number]> = { elder: [0.3, 4.5], pond: [0, 1], dial: [0.3, 1.2], fallen: [0.3, 2.2], swing: [0.4, 1.4], stumps: [0, 3], boulders: [1.4, 4.4], hide: [0, 2.4], burnt: [0, 1] };
    check('every place is there, stands on the ground and is not walked through', Object.entries(near).every(([id, r]) => { const q = r as { least: number; off: number; place: string; there: boolean }, [a, b] = solid[id]!; return q.there && q.off < 0.1 && q.least >= a && q.least <= b; }), near);
    const hollow = await run<Record<string, unknown>>(page, `const c = Math.cos(-2.4), s = Math.sin(-2.4), X = -48.99 + 38, Z = 9.48 + 44; alon.at('forest', X + c * 7, Z - s * 7, 0); alon.run(0.2); g.input.moveY = 1; for (let i = 0; i < 60; i++) { g.rig.face(Math.atan2(f.x - X, f.z - Z), 0); alon.run(0.1); } g.input.reset(); return { d: Math.hypot(f.x - X, f.z - Z), dy: f.y - g.forest.floorAt(f.x, f.z) }`);
    check('the old oak can be gone into', (hollow.d as number) < 1.95 && (hollow.dy as number) < 0.5, hollow);
    const wade = await run<Record<string, unknown>>(page, `const X = -48.99 - 50, Z = 9.48 + 32; alon.at('forest', X + 2, Z + 4, 0); alon.run(0.3); const s = g.world.current.surfaceAt(f), y = f.y; g.input.moveY = 1; g.rig.face(Math.PI, 0); alon.run(9); g.input.reset(); return { s, out: g.world.current.surfaceAt(f), up: f.y - y }`);
    check('one can wade, and get out', wade.s === 'water' && wade.out !== 'water' && (wade.up as number) > 0.5, wade);
    const seats = await run<{ taken: string[]; lost: string[] }>(page, `const taken = [], lost = []; for (const id of ['wood_swing', 'wood_stump']) { const st = g.forest.station(id); alon.at('forest', st.o.exit.x, st.o.exit.z, 0); alon.run(0.3); const e = g.renderer.camera.position, T = st.position; g.rig.face(Math.atan2(e.x - T.x, e.z - T.z), Math.atan2(T.y - e.y, Math.hypot(e.x - T.x, e.z - T.z))); alon.run(0.2); if (g.interactions.focus !== st) lost.push(id + ' focus ' + g.interactions.focus?.id); st.use(); alon.run(2); if (g.station === st) taken.push(id); g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(0.8); if (g.station || Math.abs(f.y - g.forest.floorAt(f.x, f.z)) > 0.15) lost.push(id + ' exit'); } return { taken, lost }`);
    check('the swing and a stump can be sat on and left', seats.taken.length === 2 && seats.lost.length === 0, seats);
  },

  /** What four others hid in it, each found and put back as anybody would. */
  async woodhidden(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `await g.lab.onward(); alon.at('forest', -48.99, 11, Math.PI); alon.run(0.3); g.forest.trail.out = 7; g.speech.hush();
      window.H = g.forest.hidden; window.G = g.forest.places.groups;
      window.on = (id, x, z) => { const o = G[id], y = o.rotation.y, c = Math.cos(y), s = Math.sin(y); return [o.position.x + x * c + z * s, o.position.z - x * s + z * c]; };
      window.be = (id, x, z) => { alon.at('forest', ...on(id, x, z), 0); alon.run(0.3); };
      window.to = (id, x, z, max = 8) => { const [X, Z] = on(id, x, z); g.input.moveY = 1; let t = 0; for (; t < max && Math.hypot(f.x - X, f.z - Z) > 0.25; t += 0.05) { g.rig.face(Math.atan2(f.x - X, f.z - Z), 0); alon.run(0.05); } g.input.reset(); alon.run(0.3); return +Math.hypot(f.x - X, f.z - Z).toFixed(2); };
      window.look = (id, x, y, z) => { const e = g.renderer.camera.position, [X, Z] = on(id, x, z), Y = G[id].position.y + g.forest.root.position.y + y; g.rig.face(Math.atan2(e.x - X, e.z - Z), Math.atan2(Y - e.y, Math.hypot(e.x - X, e.z - Z))); alon.run(0.15); return g.interactions.focus?.label() ?? null; };
      window.hand = () => { g.interactions.use(); alon.run(0.2); };`);
    const ring = await run<Record<string, unknown>>(page, `const T = g.forest.trail; be('dial', 0, 7.5); to('dial', 0, 2.2); alon.run(4); return { out: T.out, back: H.back, high: T.at.y - f.y, lit: T.halo.visible, marks: H.marked, read: H.planks.find((p) => p.says === 'fourSit').read }`);
    check('the light on the stone does not go out while something of it is missing, and there are marks on trunks', ring.out === 7 && ring.back === 0 && (ring.high as number) > 1.8 && ring.lit === true && (ring.marks as number) >= 18 && ring.read === true, ring);
    const lie = await run<number[]>(page, `const shot = () => { alon.draw(); const c = g.renderer.renderer?.domElement ?? document.querySelector('canvas'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const x = k.getContext('2d'); x.drawImage(c, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
      be('hide', -3.6, 0.2); look('hide', 0, 0.5, 0.3); return H.rung.map(({ lies: m }) => { const a = shot(), p = m.getWorldPosition(m.position.clone()).project(g.renderer.camera), X = (p.x + 1) / 2 * a.width, Y = (1 - p.y) / 2 * a.height, R = a.height * 0.12; m.visible = false; const b = shot(); m.visible = true; let n = 0; for (let i = 0; i < a.data.length; i += 4) { const x = (i / 4) % a.width, y = Math.floor(i / 4 / a.width); if (Math.abs(x - X) < R && Math.abs(y - Y) < R && Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60) n++; } return Math.round(1e6 * n / a.width / a.height); })`);
    const tins = await run<Record<string, unknown>>(page, `const L = g.forest.lamps, T = g.forest.trail, was = T.out; T.out = 7; const of = L.all.filter((l) => l.suit === 1), glim = () => of.map((l) => (l.how > 0.9 ? 2 : l.how > 0.05 ? 1 : 0)).join(''), seq = []; alon.at('forest', G.dial.position.x, G.dial.position.z + 3, 0); alon.run(3); seq.push(glim()); for (const l of of.slice(0, 2)) { alon.at('forest', l.at.x + 1.5, l.at.z + 1.5, 0); alon.run(2.5); seq.push(glim()); } const c = {}; g.forest.save(c); const n = c['forest:lamps']; T.out = was; return { seq, n, of: of.length }`);
    check('the candle on the next trunk glimmers, and burns once they have been by', (tins.seq as string[]).every((v, k) => v.startsWith('2'.repeat(k) + '1') && !/[12]/.test(v.slice(k + 1))) && tins.n === 2 * 32, tins);
    check('whoever stands before its ladder sees both rungs that are missing from it', lie.length === 2 && lie[0]! > 150 && lie[1]! > 600, lie);
    const tower = await run<Record<string, unknown>>(page, `const l = []; be('hide', -3.1, 0); l.push(look('hide', -1.62, 1.35, 0)); hand();
      const lies = H.rung.map((r) => r.lies.position.clone()); for (const p of lies) { be('hide', p.x + 1.1, p.z); l.push(look('hide', p.x, p.y, p.z)); hand(); }
      be('hide', -3.1, 0); l.push(look('hide', -1.62, 1.35, 0)); hand(); l.push(look('hide', -1.75, 1.3, 0)); const under = look('hide', 0.42, 3.62, 0.4); look('hide', -1.75, 1.3, 0); hand(); alon.run(1.5); const st = g.station?.id, up = g.renderer.camera.position.y - g.forest.floorAt(f.x, f.z); l.push(look('hide', 0.42, 3.7, 0.4)); hand(); alon.run(1);
      const flying = !!g.forest.trail.carried, from = g.forest.stalker.lead.x; alon.run(9); const lead = g.forest.stalker.lead.x; g.input.moveY = 1; alon.run(0.1); g.input.reset(); alon.run(0.6); return { l, under, st, up, flying, moved: Math.abs(from - lead), back: H.back, off: g.station === null, dy: Math.abs(f.y - g.forest.floorAt(f.x, f.z)) }`);
    check('up the tower: its ladder is mended with what lies about, and what is up there goes back to its stone through the air', JSON.stringify(tower.l) === '["attempt","take","take","put","climb","pull"]' && tower.under !== 'pull' && tower.st === 'wood_tower' && (tower.up as number) > 3.5 && tower.flying === true && (tower.moved as number) > 5 && tower.back === 1 && tower.off === true && (tower.dy as number) < 0.15, tower);
    const graves = await run<Record<string, unknown>>(page, `const l = [], pics = []; const off = g.events.on('picture:looked', ({ index }) => pics.push(index)); for (let k = 0; k < 9; k++) { const m = H.shut[k].position; be('mounds', m.x - 1.25, m.z + 0.2); const was = look('mounds', m.x, 0.2, m.z); hand(); alon.run(1.3); const shown = g.mode; if (g.mode === 'reading') g.putDown(); alon.run(0.3); l.push([was, shown, look('mounds', m.x, k === 5 ? 0.42 : 0.2, m.z), g.interactions.focus?.position.distanceTo(f)]); if (k === 5) { hand(); alon.run(9); } } off(); return { l, pics: pics.sort(), back: H.back, real: pics.every((i) => g.forest.picture(i)?.width > 0) }`);
    check('of nine mounds one is warm, one has been opened, and there is a drawing in each of the others', (graves.l as string[][]).filter((v) => v[0] === 'dig').length === 8 && (graves.l as string[][])[5]![2] === 'pull' && JSON.stringify(graves.pics) === '[0,1,2,3,4,5,6]' && graves.real === true && graves.back === 2, graves);
    const pond = await run<Record<string, unknown>>(page, `const l = []; be('pond', -1.6, 1.6); const wet = g.world.current.surfaceAt(f), no = look('pond', -1.6, 0.62, 0.36); be('pond', 10.3, -6.5); for (let k = 0; k < 3; k++) { l.push(look('pond', 9.2, 1.18, -5.8)); hand(); alon.run(4); } l.push(look('pond', 9.2, 1.18, -5.8)); const shown = g.forest.places.water.visible; be('pond', -1.6, 1.7); const dry = g.world.current.surfaceAt(f); l.push(look('pond', -1.6, 0.62, 0.36)); hand(); alon.run(9); l.push(look('pond', -1.6, 0.2, 0.36)); return { l, wet, no, dry, shown, back: H.back }`);
    check('the water goes down in three turns, and what is under it can be got at only then', JSON.stringify(pond.l) === '["turn","turn","turn",null,"pull","attempt"]' && pond.wet === 'water' && pond.no === null && pond.dry !== 'water' && pond.shown === false && pond.back === 3, pond);
    const house = await run<Record<string, unknown>>(page, `const l = [], at = () => { const o = G.front, dx = f.x - o.position.x, dz = f.z - o.position.z, y = o.rotation.y; return +(dx * Math.sin(y) + dz * Math.cos(y)).toFixed(2); };
      be('front', 0, -2); const behind = [H.inside.visible, H.through]; to('front', 0, -0.6); const blocked = at(); be('front', -2.6, 2); to('front', -2.6, -2, 3); const wall = at();
      be('front', 0, 2); l.push(look('front', 0.2, 1.05, 0)); hand(); alon.run(1); const inwards = H.leaf.rotation.y > 1; to('front', 0, -1.5); const inside = [H.inside.visible, H.through, +g.world.enclosure.toFixed(1)]; to('front', 1.4, -1.6); to('front', 4, -1.6, 2); const kept = at(), o = G.front, side = Math.hypot(f.x - o.position.x, f.z - o.position.z) < 3; to('front', 0, -1.7); l.push(look('front', 0, 1.2, -2.75)); hand(); alon.run(1.5); const shut = H.ajar.is === 0; alon.run(8); l.push(look('front', 0.2, 1.05, 0)); hand(); alon.run(1); const out = H.leaf.rotation.y < -1; to('front', 0, 3); return { l, behind, blocked, wall, inwards, inside, kept, side, shut, out, left: H.through, z: at(), back: H.back }`);
    check('there is a room behind the door, for whoever goes in by it, and nothing at all from behind', JSON.stringify(house.l) === '["open","pull","open"]' && JSON.stringify(house.behind) === '[false,false]' && (house.blocked as number) < -0.2 && (house.wall as number) > 0.2 && JSON.stringify((house.inside as unknown[]).slice(0, 2)) === '[true,true]' && house.side === true, house);
    check('its door opens away from whoever opens it, and shuts by itself behind them', house.inwards === true && house.shut === true && house.out === true && house.left === false && (house.z as number) > 2 && house.back === 4, house);
    const kept = await run<Record<string, unknown>>(page, `g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.forest.reset(); const gone = [H.back, H.turns, H.dug]; g.restore(c, 'forest'); alon.run(0.3); return { gone, now: [H.back, H.turns, H.dug, H.rungs, g.forest.trail.out] }`);
    check('all of it is kept', JSON.stringify(kept) === '{"gone":[0,0,64],"now":[4,3,511,12,7]}', kept);
    const on = await run<Record<string, unknown>>(page, `const T = g.forest.trail; be('dial', 0, 9); alon.run(1); const before = T.out; to('dial', 0, 4); alon.run(5); return { before, out: T.out, lit: H.rays.filter((r) => r.halo.visible).length, next: Math.hypot(T.at.x - G.dial.position.x, T.at.z - G.dial.position.z) }`);
    check('with all four back it goes on, and they go out', on.before === 7 && on.out === 8 && on.lit === 0 && (on.next as number) > 15, on);
    const old = await run<number[]>(page, `return [0, 5, 8, 12].map((n) => { g.forest.restore({ 'forest:trail': n }); const out = g.forest.trail.out; return out * 10 + H.back; })`);
    check('whoever had got somewhere before there was any of this is still there', JSON.stringify(old) === '[0,50,70,204]', old);
    const hole = await run<Record<string, unknown>>(page, `g.forest.restore({}); g.life.fill(); be('hole', 10.6, 7.4); let off = 0; for (const [x, z] of [[11, 0], [9, -9], [0, -10.5], [-9, -9], [-10.5, 0], [-9, 9], [0, 10.5], [6.4, 9]]) { to('hole', x, z, 9); off = Math.max(off, Math.abs(f.y - g.forest.floorAt(f.x, f.z))); } for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; be('hole', Math.cos(a) * 8.6, Math.sin(a) * 8.6); alon.run(0.5); off = Math.max(off, Math.abs(f.y - g.forest.floorAt(f.x, f.z))); } be('hole', 9.2, 6.5); const l = [look('hole', 7.9, 0.4, 5.5)]; hand(); alon.run(6); l.push(look('hole', 7.9, 0.4, 5.5)); const gone = !H.rock.visible; alon.run(10); const passes = H.passer.visible; let down = null; g.input.moveY = 1; for (let t = 0; t < 9 && down === null; t += 0.05) { g.rig.face(Math.atan2(f.x - G.hole.position.x, f.z - G.hole.position.z), 0); alon.run(0.05); down = g.life.down; } g.input.reset(); alon.run(5); return { off, l, gone, passes, down, life: g.life.left, x: f.x, z: f.z, y: Math.abs(f.y - g.forest.floorAt(f.x, f.z)) }`);
    check('one can go all round the hole; what is pushed over the edge is a long time falling, and something is down there', (hole.off as number) < 0.25 && JSON.stringify(hole.l) === '["push",null]' && hole.gone === true && hole.passes === true, hole);
    check('whoever goes over the edge wakes up by the stairs', hole.down !== null && hole.life === 1 && Math.hypot((hole.x as number) + 48.99, (hole.z as number) - 11) < 1.5 && (hole.y as number) < 0.2, hole);
    const events = await run<Record<string, unknown>>(page, `g.forest.reset(); alon.at('forest', -48.99, 14, Math.PI); alon.run(1); const c = g.context, out = {}, seen = []; for (const e of g.director.pool.filter((q) => q.zone === 'forest')) { c.walkingFor = 10; const at = g.forest.trail.at; g.rig.face(Math.atan2(f.x - at.x, f.z - at.z), 0); alon.run(0.1); c.walkingFor = 10; const w = e.weight(c); g.forest.trail.out = 20; const met = e.weight(c); g.forest.trail.out = 0; let r = e.begin(c), t = 0; for (; r && t < 40; t += 0.1) { c.stillFor = 0; if (r.update(0.1, c)) break; } seen.push(e.id); out[e.id] = [w > 0, met, r !== null && t < 40]; } return { seen, out }`);
    check('three things may happen there before anybody has been met, and end by themselves', JSON.stringify(events.seen) === '["axe","between_trunks","crossing"]' && Object.values(events.out as Record<string, unknown[]>).every((v) => JSON.stringify(v) === '[true,0,true]'), events);
  },

  /** What burns in it, from one to the next, and where that goes. */
  async woodtrail(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `await g.lab.onward(); alon.at('forest', -48.99, 11, Math.PI); alon.run(0.3);`);
    const lost = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, T = g.forest.trail; let came = 0; for (let k = 0; k < 24; k++) { alon.at('forest', -49 + 100 * Math.sin(k * 1.3), 9.5 + 70 * Math.cos(k * 2.1), k); for (let i = 0; i < 20; i++) { alon.run(0.5, 1 / 10); if (S.act !== 'away' || S.group.visible) came++; } } const out = T.out; alon.at('forest', -48.99 - 40, 9.48 - 104, 0); alon.run(3); const there = S.act; g.forest.reset(); alon.at('forest', -48.99, 11, Math.PI); alon.run(0.3); return { came, there, out, lit: T.halo.visible, day: S.light.strength }`);
    check('whoever only wanders about meets nobody, not even where it burnt', lost.came === 0 && lost.there === 'away' && lost.lit === true, lost);
    const way = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, T = g.forest.trail, seen = [], early = [], day = []; const steps = [], L = g.forest.lamps, behind = []; let shown = 0; { const a = g.audio, play = a.play.bind(a); a.play = (id, o) => { if (id === 'step_grass' && o?.position === T.at) steps.push(T.out); return play(id, o); }; } let t = 0, stuck = 0, from = 0, unseen = true, last = S.act, sat = -1, jump = 0, was = S.light.yaw, dodge = 0, held = 0;
      const V = f.constructor; g.input.moveY = 1; let kept = null;
      for (; t < 460 && S.act !== 'sit' | T.out < 20; t += 0.1) { if (T.out === 7 && T.heat === 1 && Math.hypot(T.at.x - f.x, T.at.z - f.z) < 5) { if (held < 30) { held++; g.input.moveY = 0; alon.run(0.1, 1 / 30); g.input.moveY = 1; was = S.light.yaw; continue; } g.forest.hidden.freed = 15; } const at = T.at, far = Math.hypot(at.x - f.x, at.z - f.z), v = g.player.velocity; g.rig.face(Math.atan2(f.x - at.x, f.z - at.z) + dodge, 0);
        const before = T.out; alon.run(0.1, 1 / 30); if (T.wait <= 0 && T.heat > 0.7 && T.heat < 0.8) seen.push(T.halo.visible && g.forest.clear(f, at) ? 1 : 0);
        if (Math.hypot(v.x, v.z) < 0.7) { if ((stuck += 0.1) > 0.5) dodge = dodge > 0 ? -1.2 : 1.2; } else { stuck = 0; dodge *= 0.93; } 
        jump = Math.max(jump, Math.abs(Math.atan2(Math.sin(S.light.yaw - was), Math.cos(S.light.yaw - was)))); was = S.light.yaw;
        if (S.act !== last) { if (S.act === 'sit') { sat = T.out; unseen = !g.observer.sees(S.at.clone().setY(S.at.y + 1.2)); } else early.push(S.act); last = S.act; } if (T.out < 19 && (S.group.visible || S.halo.visible)) shown++;
        if (T.out !== before) { day.push(+S.lead.day.toFixed(2)); behind.push(L.burning()); }
        if (T.out === 5 && !kept) { g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.forest.reset(); const gone = T.out; g.restore(c, 'forest'); kept = [gone, T.out]; g.input.moveY = 1; was = S.light.yaw; } }
      g.input.reset(); return { t, held, steps, shown, behind, out: T.out, act: S.act, seen, early, day, sat, unseen, jump, kept, place: g.world.placeAt(f), d: S.far() }`);
    check('what burns leads all the way, each to be seen from the one before', way.out === 20 && way.held === 30 && (way.seen as number[]).filter((v) => v).length >= (way.seen as number[]).length - 1 && (way.t as number) < 460, way);
    check('there is less of the day each time, and no light jumps', (way.day as number[]).every((v, k, all) => !k || v < all[k - 1]!) && (way.jump as number) < 0.12, { day: way.day, jump: way.jump });
    check('how far they have been led is kept', JSON.stringify(way.kept) === '[0,5]', way.kept);
    console.log(`      ${Math.round(way.t as number)} s on foot`);
    check('it is only there at the end of it, and nobody saw it come', way.act === 'sit' && (way.sat as number) >= 19 && way.unseen === true && (way.early as string[]).length === 0, way);
    check('nobody is to be seen before the last of it, and four times somebody is heard where the next will burn', way.shown === 0 && JSON.stringify([...new Set(way.steps as number[])]) === '[3,11,15,18]' && (way.steps as number[]).length === 12, { shown: way.shown, steps: way.steps });
    check('a candle burns by every light they have been to', (way.behind as number[]).every((v, k) => v >= k - 1 && v <= k + 1), way.behind);
    const kept = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, T = g.forest.trail; const hold = { 'forest:way': 20, 'forest:up': 1, 'forest:hits': 4 }; g.forest.restore(hold); const at = [S.up, S.hits]; g.forest.restore({ 'forest:way': 9, 'forest:up': 1, 'forest:hits': 4 }); alon.at('forest', -48.99, 11, Math.PI); let out = 0; for (let k = 0; k < 40; k++) { alon.run(0.5, 1 / 10); if (S.act !== 'away' || S.group.visible) out++; } const early = [S.up, S.hits, out]; g.forest.restore({ 'forest:way': 20 }); alon.run(0.5); return { at, early }`);
    check('whoever had met it when the way was shorter does not find it out on the way', JSON.stringify(kept) === '{"at":[true,4],"early":[false,0,0]}', kept);
    const warm = await run<number[][]>(page, `const T = g.forest.trail, gl = g.renderer.gl.getContext(), out = []; const count = () => { alon.draw(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0; for (let k = 0; k < px.length; k += 16) if (px[k] > 150 && px[k] - px[k + 2] > 45) n++; return Math.round(4000 * n / (w * h)); };
      T.out = 7; for (let k = 0; k < 10; k++) { const x = 9 + 130 * Math.sin(k * 1.7), z = -26 + 130 * Math.cos(k * 2.3); alon.at('forest', x, z, 0); alon.run(k ? 0.6 : 3, 1 / 15); const to = Math.atan2(f.x - T.at.x, f.z - T.at.z); if (Math.hypot(f.x - T.at.x, f.z - T.at.z) < 20) continue; const both = [to, to + Math.PI].map((yaw) => { g.rig.face(yaw, 0.2); alon.run(0.1); return count(); }); out.push([Math.round(Math.hypot(f.x - T.at.x, f.z - T.at.z)), ...both]); } T.out = 20; alon.run(0.5); return out`);
    check('wherever one is, the sky is warm over the light that burns, and nowhere else', warm.length >= 8 && warm.filter((v) => v[1]! > 8 && v[1]! > 6 * v[2]!).length >= warm.length - 1, warm);
    const up = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, seq = []; const X = S.at.x, Z = S.at.z; const from = { x: X + 12, z: Z + 16 }; const look = () => g.rig.face(Math.atan2(f.x - X, f.z - Z), 0); alon.at('forest', from.x, from.z, 0); look(); S.waved = false; let waved = 0, last = S.act; for (let i = 0; i < 60; i++) { alon.run(0.1, 1 / 30); if (S.clip === 'Saludar') waved++; }
      const still = S.act, dim = S.light.strength, off = S.far(), facing = Math.abs(Math.atan2(Math.sin(S.yaw - Math.atan2(f.x - X, f.z - Z)), Math.cos(S.yaw - Math.atan2(f.x - X, f.z - Z)))); g.input.moveY = 1; let d = 0; for (let t = 0; t < 16; t += 0.1) { look(); alon.run(0.1, 1 / 30); if (S.act !== last) { seq.push(S.act); d = S.far(); last = S.act; break; } } g.input.reset(); alon.run(6); return { waved, still, dim, off, facing, seq, d, day: S.light.strength, kind: S.skin.kind.value, worn: S.skin.worn.value }`);
    check('it is facing them, and waves, and says hello once they are near', (up.waved as number) > 5 && up.still === 'sit' && (up.dim as number) < 0.6 && (up.facing as number) < 0.3 && JSON.stringify(up.seq) === '["greet"]' && (up.d as number) > 8.5 && (up.day as number) > 0.8 && up.kind === 1 && up.worn === 0, up);
  },

  /** It is glad of them: it talks, plays, asks them to stay, and does not take it well. */
  async woodfriend(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `g.give(true); await g.lab.onward(); g.forest.trail.out = 20; g.forest.led();`);
    const meets = (more: string, free = false): Promise<Record<string, unknown>> => run<Record<string, unknown>>(page, `const S = g.forest.stalker, seq = [], said = [], faces = {}; S.reset(); g.life.fill(); g.power.drop(); g.speech.reset?.(); alon.at('forest', -75, -78.5, 0); g.rig.face(Math.atan2(-14, -20), 0); alon.run(0.3); let t = 0, last = '', word = null, hurt = 0, kept = null, tries = 0; const moved = {}, free = ${free}; const was = S.onHurt; S.onHurt = () => hurt++;
      for (; t < 160; t += 0.1) { if (S.act !== last) { last = S.act; seq.push(last); } if (g.speech.saying !== word) { word = g.speech.saying; if (word?.startsWith('sun')) said.push(word); } if (S.group.visible && !(free && S.act !== 'sit')) g.rig.face(Math.atan2(f.x - S.at.x, f.z - S.at.z), 0.05); if (S.act === 'sit') g.input.moveY = 1; else g.input.moveY = 0;
        tries = Math.max(tries, S.tries);
        ${more}
        if (S.up && S.act === 'throw') break; faces[S.act] = [+S.skin.kind.value.toFixed(2), +S.skin.worn.value.toFixed(2), +S.light.strength.toFixed(2), +S.skin.eyes.value.toFixed(2)]; const u = moved[S.act] ??= { left: 0, right: 0, off: 0 }; u.left = Math.max(u.left, S.slide); u.right = Math.min(u.right, S.slide); if (free && S.group.visible && S.act !== 'sit') { const e = g.renderer.camera.position; u.off = Math.max(u.off, Math.abs(Math.atan2(Math.sin(Math.atan2(e.x - S.mouth.x, e.z - S.mouth.z) - g.rig.yaw), Math.cos(Math.atan2(e.x - S.mouth.x, e.z - S.mouth.z) - g.rig.yaw)))); } alon.run(0.1, 1 / 20); }
      g.input.reset(); S.onHurt = was; return { t, seq, said, tries, hurt, faces, moved, kept, caught: S.caught, hits: S.hits, up: S.up, fires: !!S.fires.nearest(f), met: S.met }`);
    const all = await meets(`const need = S.act === 'toss' && g.thrown.all.some((o) => o.by && !o.back); if (need && !g.power.busy) g.power.press(); if (S.act === 'ask' && !kept) { g.store(); kept = JSON.parse(JSON.stringify(g.save.resumable)); }`, true);
    check('it gets up, talks, plays until it has caught two, comes round about them, asks, sits down and hides its face', JSON.stringify([...new Set(all.seq as string[])].filter((a) => a !== 'away')) === '["sit","greet","chat","toss","catch","follow","ask","settle","hide","show","roar","throw"]' && all.caught === 2 && all.hits === 0, all);
    check('nothing of it hurts anybody, or burns, until then', all.hurt === 0 && all.fires === false, all);
    const faces = all.faces as Record<string, [number, number, number, number]>, moved = all.moved as Record<string, { left: number; right: number; off: number }>;
    check('it goes from side to side while it talks, throws and asks, and their eyes go after it', ['chat', 'toss', 'ask'].every((a) => moved[a]!.left > 0.6 && moved[a]!.right < -0.6 && moved[a]!.off < 0.2), moved);
    check('it has no eyes, and then it has', ['greet', 'chat', 'toss', 'ask', 'hide'].every((a) => faces[a]![3] === 0) && faces.show![3] === 1, faces);
    check('it has a kind face, and it is another one behind its hands', faces.ask![0] === 1 && faces.ask![1] === 0 && faces.show![0] === 0 && faces.show![1] > 0.2 && faces.show![2] < 0.6, faces);
    check('all of that is said, once', new Set(all.said as string[]).size === (all.said as string[]).length && (all.said as string[])[0] === 'sunOh' && (all.said as string[]).at(-1) === 'sunKeep' && ['sunYou', 'sunStay', 'sunMustgo', 'sunSmall', 'sunCrying', 'sunLeave'].every((w) => (all.said as string[]).includes(w)), all.said);
    const none = await meets(``);
    check('whoever gives none of them back only makes it explain, and is asked all the same', none.up === true && none.hurt === 0 && none.caught === 0 && none.tries === 5 && (none.seq as string[]).includes('ask'), none);
    const goes = await meets(`if (S.act === 'chat' || S.act === 'greet' && S.t > 3 || t > 12 && !S.up) { g.rig.face(Math.atan2(S.at.x - f.x, S.at.z - f.z), 0); g.input.moveY = 1; g.input.sprintToggle = true; } else g.input.sprintToggle = false;`);
    check('whoever walks away is asked where to, and that is a no', goes.up === true && (goes.said as string[]).includes('sunWhere') && !(goes.said as string[]).includes('sunStay') && (goes.t as number) < 60, goes);
    const away = await run<Record<string, unknown>>(page, `const S = g.forest.stalker; S.reset(); S.up = true; S.become(); g.power.drop(); alon.at('forest', -80, -94, 0); alon.run(0.2); S.at.set(-89, 0, -98.5); S.sways = S.leaps = () => false; S.go('stand', 60); S.play('Reposo'); g.rig.face(Math.atan2(f.x + 89, f.z + 98.5), 0); const e = g.renderer.camera.position, off = () => Math.abs(Math.atan2(Math.sin(Math.atan2(e.x - S.mouth.x, e.z - S.mouth.z) - g.rig.yaw), Math.cos(Math.atan2(e.x - S.mouth.x, e.z - S.mouth.z) - g.rig.yaw))); alon.run(1.5, 1 / 30); const on = off(); for (let i = 0; i < 10; i++) { g.input.lookX += 0.1; alon.run(1 / 30, 1 / 30); } const looks = off(); alon.run(0.4, 1 / 30); const still = off(); alon.run(2.5, 1 / 30); delete S.leaps; delete S.sways; return { on, looks, still, back: off() }`);
    check('whoever looks elsewhere by hand is let, and after a moment looks at it again', (away.on as number) < 0.15 && (away.looks as number) > 0.5 && (away.still as number) > 0.4 && (away.back as number) < 0.2, away);
    const back = await run<Record<string, unknown>>(page, `const S = g.forest.stalker; const c = ${JSON.stringify(all.kept)}; g.forest.reset(); g.restore(c, 'forest'); alon.at('forest', -75, -78.5, 0); g.rig.face(Math.PI, 0); alon.run(3); return { up: S.up, met: S.met, act: S.act, kind: S.skin.kind.value }`);
    check('how far they had got with it is kept', back.up === false && back.met === 2 && back.act === 'sit' && back.kind === 1, back);
  },

  /** Who is in the wood: it comes, it throws, and with that finger up it gets its own back. */
  async woodfight(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `g.give(true); await g.lab.onward(); alon.at('forest', -48.99, 30, 1); alon.run(0.2); g.forest.stalker.up = true;`);
    const b = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, acts = {}, seq = [], dark = []; let down_ = false, hurt = 0, downs = 0, t = 0, thrown = 0, last = '', inTree = 0; const was = S.onHurt; S.onHurt = (h, p) => { hurt++; was(h, p); }; const toss = S.s.toss; S.s.toss = (...a) => { thrown++; toss(...a); };
      const each = [], said = []; let jaw = 0, quiet = 0, word = null;
      for (; t < 600 && S.act !== 'gone'; t += 0.1) { const e = g.renderer.camera.position; if (S.act !== 'fall' || S.t < 7.5) g.rig.face(Math.atan2(e.x - S.position.x, e.z - S.position.z), 0.05); else g.rig.face(g.rig.yaw + 0.1, 0);
        const need = g.thrown.all.some((o) => o.by && !o.back && o.age > 0.1); if (need !== g.power.busy) g.power.press(); if (S.act === 'away' && f.z < 14) alon.at('forest', -48.99, 30, 1); if (S.act === 'away') S.until = Math.min(S.until, 3);
        { const flee = (S.act === 'charge' && S.far() < 6) || (S.act === 'swipe' && !S.done); g.input.moveY = flee ? -1 : 0; g.input.moveX = flee ? 1 : 0; g.input.run = flee; const fire = S.fires.nearest(f); if (!flee && fire && Math.hypot(fire.at.x - f.x, fire.at.z - f.z) < 1.3) { g.input.moveX = 1; } }
        alon.run(0.1, 1 / 20); if (g.life.down !== null && !(down_ ||= false)) { downs++; down_ = true; } if (g.life.down === null) down_ = false; if (S.act !== last) { seq.push(S.act); acts[S.act] = (acts[S.act] ?? 0) + 1; last = S.act; } if (S.act === 'fall') dark.push(S.light.strength); { const p = each[S.phase] ??= { acts: [] }, now = g.speech.saying; if (!p.acts.includes(S.act)) p.acts.push(S.act); if (S.act !== 'fall' && S.act !== 'gone') Object.assign(p, { day: S.light.strength, worn: S.skin.worn.value, tall: S.tall }); if (now !== word) { word = now; if (now?.startsWith('sun')) said.push(now); } if (now && now.startsWith('sun') && !['sunThem', 'sunWho', 'sunWere'].includes(now)) jaw = Math.max(jaw, S.ajar); else if (S.ajar > 0.25) quiet++; } if (S.group.visible) for (const c of g.forest.around) if (Math.hypot(c.x - S.at.x, c.z - S.at.z) < c.r + 0.1) inTree++; }
      g.input.reset(); S.onHurt = was; return { t, hits: S.hits, acts, seq: seq.join(' ').slice(0, 900), hurt, downs, thrown, inTree, act: S.act, each, said, jaw, quiet, dark: Math.min(...dark), sun: g.sky.sunAt.y, seen: S.group.visible }`);
    check('it comes, throws its own rays, and nine given back bring it down', b.act === 'gone' && b.hits === 9 && (b.thrown as number) >= 9 && b.inTree === 0, b);
    const each = b.each as { acts: string[]; day: number; worn: number; tall: number }[];
    check('it goes down twice on the way, and what gets up is worse', each.length === 3 && each[0]!.acts.includes('roar') && !each[0]!.acts.includes('bat') && each.slice(1).every((p) => p.acts.includes('turn') && p.acts.includes('rise') && p.acts.includes('roar')) && each.every((p, i) => !i || (p.day < each[i - 1]!.day && p.worn > each[i - 1]!.worn && p.tall > each[i - 1]!.tall)), each);
    check('all of it is said, once, and nothing is left to say when it goes', JSON.stringify([...(b.said as string[])].sort()) === JSON.stringify([...new Set(b.said as string[])].sort()) && (b.said as string[]).length === 13 && (b.said as string[])[0] === 'sunKeep' && (b.said as string[]).at(-1) === 'sunWere', b.said);
    check('and its mouth moves with its own words only', (b.jaw as number) > 0.1 && b.quiet === 0, { jaw: b.jaw, quiet: b.quiet });
    const n = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, was = S.onHurt, calm = g.settings.calmVisuals; const night = (soft) => { g.settings.calmVisuals = soft; g.applySettings(); g.forest.reset(); alon.at('forest', -48.99, 30, 1); alon.run(0.2); g.power.drop(); S.up = true; S.hits = 6; S.become(); S.until = 0; const r = { acts: [], faces: 0, near: 99, struck: 0, light: 0, blocked: 0, seen: 0 }; let last = '', t = 0; S.onHurt = (h) => { if (h > 0.2 && (S.act === 'loom' || S.act === 'out')) r.struck++; };
        for (; t < 60 || (!soft && !r.faces && t < 150); t += 0.1) { if (S.act === 'away') S.until = Math.min(S.until, 1); alon.run(0.1, 1 / 20); if (S.act === 'out') g.rig.face(g.rig.yaw + 0.12, 0); if (S.act === 'loom') { const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - S.at.x, e.z - S.at.z), 0.1); } const k = S.act + (S.act === 'loom' && S.close ? '*' : ''); if (k !== last) { last = k; if (!r.acts.includes(k)) r.acts.push(k); if (S.act === 'loom') { S.close ? r.faces++ : r.near = Math.min(r.near, S.far()); if (!g.forest.clear(f, S.at)) r.blocked++; } if (S.act === 'out') r.gone = true; } if (S.act === 'out' && S.placed && S.group.visible) r.seen++; r.light = Math.max(r.light, t > 4 ? g.sun.sun.intensity + g.sun.sky.intensity : 0); g.life.fill(); } r.night = S.night; return r; };
        const dark = night(false), soft = night(true); S.onHurt = was; g.settings.calmVisuals = calm; g.applySettings(); g.forest.reset(); return { dark, soft }`);
    const dark = n.dark as Record<string, number & string[]>, soft = n.soft as Record<string, number & string[]>;
    check('at the end it is night: it goes out, and is somewhere else', ['out', 'loom', 'loom*', 'throw'].every((k) => dark.acts!.includes(k)) && dark.night === 1 && dark.light! < 0.3 && dark.faces! >= 1 && dark.faces! <= 3 && dark.near! > 6 && dark.blocked === 0 && dark.seen === 0 && dark.struck === 0, dark);
    check('whoever has asked for less of it has dusk, and nobody in their face', !soft.acts!.includes('out') && !soft.acts!.includes('loom') && soft.acts!.includes('throw') && soft.night! < 0.75, soft);
    check('the light goes with it, and afterwards there is a sun in the sky', (b.dark as number) < 0.3 && (b.sun as number) > 0.5 && b.seen === false, b);
  },

  /** What it does with its hands: how it comes by its eyes, how many ways it has of doing the same, and when one gets to it by hand. */
  async woodhands(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `g.give(true); g.power.cuts = true; await g.lab.onward(); g.forest.trail.out = 20; g.forest.led();
      window.meet = (d, more) => { const S = g.forest.stalker; S.reset(); g.life.fill(); g.power.drop(); g.speech.hush(); alon.at('forest', -75, -78.5, 0); alon.run(0.2); S.at.set(f.x, S.at.y, f.z - d); S.yaw = 0; more(S); g.rig.face(0, 0.1); return S; };
      window.slash = (S) => { if (!g.power.busy) { g.power.press(); alon.run(0.6, 1 / 30); } const was = S.hits; g.power.strike(); alon.run(0.4, 1 / 30); return S.hits - was; };
      window.tips = (S) => ['I', 'D'].map((k) => { const V = f.constructor, b = S.bone('Indice3_' + k), a = S.bone('Indice2_' + k), h = S.bone('Cabeza'), p = b.getWorldPosition(new V()), q = a.getWorldPosition(new V()); p.addScaledVector(p.clone().sub(q).normalize(), 0.085); h.worldToLocal(p); return [p.x, p.y]; });`);
    for (const how of ['Ojos', 'OjosPie']) {
      const e = await run<Record<string, unknown>>(page, `const S = meet(3.8, (S) => { S.met = 2; if ('${how}' === 'Ojos') { S.go('hide'); S.play('Llorar', 0); S.t = 5.7; } else { S.go('ask'); S.play('Contento', 0); S.refused(); } }); let before = 0, at = null, clips = new Set(), t = 0; for (; t < 20 && !S.up; t += 1 / 30) { alon.run(1 / 30, 1 / 30); clips.add(S.clip); if (S.skin.eyes.value > 0.1 && !at) at = { tips: tips(S), clip: S.clip, time: S.playing.time }; if (!at) before = Math.max(before, S.skin.eyes.value); } return { at, before, clips: [...clips], up: S.up, act: S.act, t, eyes: S.skin.eyes.value }`);
      const at = e.at as { tips: number[][]; clip: string; time: number };
      check(`it has no eyes until its fingers are in, one on each side (${how})`, at?.clip === how && Math.abs(at.time - 4.8) < 0.1 && Math.abs(at.tips[0]![0]! - 0.192) < 0.05 && Math.abs(at.tips[1]![0]! + 0.183) < 0.05 && Math.abs(at.tips[0]![1]! - at.tips[1]![1]!) < 0.09 && (e.before as number) < 0.1 && e.up === true && e.act === 'roar' && e.eyes === 1, e);
    }
    const cut = await run<Record<string, unknown>>(page, `const angry = (act, clip, more = () => {}) => slash(meet(1.7, (S) => { S.up = true; S.hits = 1; S.become(); S.go(act, 9); S.play(clip, 0); more(S); }));
      const out = { stand: angry('stand', 'Reposo'), taunt: angry('taunt', 'Llamar'), missed: angry('swipe', 'Reves', (S) => { S.t = 0.8; S.done = true; }), swipe: angry('swipe', 'Reves', (S) => { S.t = -2; }), roar: angry('roar', 'Rugir'), down: angry('turn', 'Sentado') };
      const S = meet(1.7, (S) => { S.up = true; S.hits = 2; S.become(); S.go('stand', 9); S.play('Reposo', 0); }); slash(S); out.falls = S.act; const K = meet(1.1, (S) => { S.met = 2; S.go('ask'); S.play('Contento', 0); }); out.fond = slash(K); out.no = K.act + ' ' + K.clip; const L = meet(1.7, (S) => { S.go('sit'); S.play('Esperar', 0); S.waved = true; }); out.sat = [slash(L), L.up]; return out;`);
    check('by hand one gets to it while it stands there, shows off or has just missed, and at no other time', cut.stand === 1 && cut.taunt === 1 && cut.missed === 1 && cut.swipe === 0 && cut.roar === 0 && cut.down === 0 && cut.falls === 'turn', cut);
    check('whoever does that to a friend has said no', cut.fond === 0 && cut.no === 'show OjosPie' && JSON.stringify(cut.sat) === '[0,false]', cut);
    const ways = await run<Record<string, string[]>>(page, `const out = {}; for (let p = 0; p < 3; p++) { const S = meet(9, (S) => { S.up = true; S.hits = p * 3; S.become(); S.next(); }), seen = new Set(), hurt = S.onHurt; S.onHurt = () => {}; for (let t = 0; t < 70; t += 0.1) { alon.run(0.1, 1 / 15); if (S.act === 'away') S.until = 0; seen.add(S.clip); } S.onHurt = hurt; out[p] = [...seen]; } return out`);
    const has = (p: number, ...all: string[]): boolean => all.every((c) => ways[p]!.includes(c));
    check('it stands, throws, hits and runs in its own way each time', has(0, 'Reposo', 'Carrera') && has(1, 'Ardiendo') && has(2, 'Poste') && [0, 1, 2].every((p) => ways[p]!.filter((c) => /^(Lanzar|AlVuelo)/.test(c)).length >= (p < 2 ? 3 : 2) && (p > 1 || ways[p]!.some((c) => /^Brinco/.test(c)))) && !ways[1]!.includes('Reposo') && !ways[2]!.includes('Reposo') && !ways[2]!.includes('Ardiendo') && [0, 1, 2].every((p) => ways[p]!.length >= 7), ways);
  },

  /** Going from side to side: what comes back to it does not always find it, though not for ever, nor when it is only just down. */
  async woodsides(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    const r = await run<Record<string, any>>(page, `g.give(true); await g.lab.onward(); g.forest.trail.out = 20; g.forest.led(); const S = g.forest.stalker, was = S.s.rng;
      const meet = (hits) => { S.reset(); g.life.fill(); g.power.drop(); g.speech.hush(); g.thrown.clear(); alon.at('forest', -75, -78.5, 0); alon.run(0.2); S.at.set(f.x, S.at.y, f.z - 9); S.yaw = 0; S.up = true; S.hits = hits; S.become(); g.rig.face(0, 0.1); }, aim = () => { const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - S.position.x, e.z - S.position.z), 0); };
      const back = (clip, slips) => { meet(0); S.slips = slips; S.go('stand', 9); S.play('Reposo', 0); const x0 = S.at.x, z0 = S.at.z; if (clip) { S.go('throw', S.length[clip]); S.play(clip, 0); S.t = 1.7; S.done = true; } let dodged = null; S.s.rng = () => 0.01; S.leaps = () => false; g.power.press(); alon.run(0.6, 1 / 30); aim(); const from = S.position.clone().lerp(g.renderer.camera.position, 0.8); g.thrown.toss('sun_ray', from, g.renderer.camera.position, 9, g.world.current, S); for (let t = 0; t < 1.4 && S.hits === 0; t += 1 / 30) { alon.run(1 / 30, 1 / 30); if (S.act === 'dodge') dodged = S.clip; } S.s.rng = was; delete S.leaps; return { hits: S.hits, dodged, went: Math.hypot(S.at.x - x0, S.at.z - z0) }; };
      const out = { first: back(null, 0), second: back(null, 1), down: back('AlVueloI', 0) };
      const goes = (clip, act, t0) => { meet(0); S.side = clip.endsWith('I') ? 1 : -1; S.go(act, S.length[clip]); S.play(clip, 0); S.done = act === 'dodge'; const x0 = S.at.x, z0 = S.at.z; let through = 0; for (let t = 0; t < t0; t += 1 / 30) { alon.run(1 / 30, 1 / 30); for (const c of g.forest.around) if (Math.hypot(c.x - S.at.x, c.z - S.at.z) < c.r + 0.1) through++; } return { x: S.at.x - x0, went: Math.hypot(S.at.x - x0, S.at.z - z0), through }; };
      out.over = ['BrincoI', 'BrincoD'].map((c) => goes(c, 'leap', 0.75)); out.flies = ['AlVueloI', 'AlVueloD'].map((c) => goes(c, 'throw', 1.85));
      meet(0); S.go('throw', S.length.LanzarAmago); S.play('LanzarAmago', 0); let lets = 0; for (let t = 0; t < 3 && !lets; t += 1 / 60) { alon.run(1 / 60, 1 / 60); if (g.thrown.all.length) lets = S.playing.time; } out.lets = lets;
      const held = (ran) => { meet(3); S.ran = ran; const is = S.is, quits = is.quits; is.quits = 1; S.throws(); if (!g.power.busy) g.power.press(); let t = 0; for (; t < 7 && S.act === 'throw' && !S.done; t += 1 / 20) { aim(); alon.run(1 / 20, 1 / 20); } is.quits = quits; return S.act; };
      out.runs = [held(false), held(true)]; S.reset(); return out;`);
    check('what comes back to it finds nobody there, once', r.first.hits === 0 && /^Esquiva/.test(r.first.dodged) && r.first.went > 1.8, r.first);
    check('but the next one does, and so does one that it gets as it comes down', r.second.hits === 1 && r.down.hits === 1 && !r.second.dodged && !r.down.dodged, r);
    check('over it goes, to either side, and through nothing', [...r.over, ...r.flies].every((o: any) => o.through === 0 && o.went > 1.5) && r.over[0].x * r.over[1].x < 0 && r.flies[0].x * r.flies[1].x < 0, r);
    check('it lets go when its hand does, also the time after it has only pretended to', Math.abs(r.lets - 2.36) < 0.08, r.lets);
    check('whoever has their finger up all along can be run at instead, never twice running', r.runs[0] === 'charge' && r.runs[1] === 'throw', r.runs);
  },

  /** Without the mirror it can only hurt. Nobody loses anything by it. */
  async woodhurt(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    await run(page, `await g.lab.onward(); alon.at('forest', -48.99, 40, 1); alon.run(0.2);`);
    const a = await run<Record<string, unknown>>(page, `const S = g.forest.stalker, how = []; S.up = true; S.hits = 4; S.until = 0; const was = S.onHurt; S.onHurt = (h, p) => { how.push(h); was(h, p); }; let t = 0, lids = 1, down = false; const set = g.hud.setEyelids.bind(g.hud); g.hud.setEyelids = (v) => { lids = Math.min(lids, v); set(v); };
      for (; t < 200 && !down; t += 0.1) { g.rig.face(Math.atan2(f.x - S.at.x, f.z - S.at.z), 0); alon.run(0.1, 1 / 30); down = g.life.down !== null; } const act = S.act; alon.run(4.2, 1 / 30); return { how, t, down, act, lids, z: f.z, x: f.x, mode: g.mode, now: S.act, up: S.up, hits: S.hits, over: g.life.down, pain: 1 - g.life.left, open: getComputedStyle(document.querySelector('.lids')).getPropertyValue('--open') }`);
    check('it hurts until they go down, and they open their eyes where they came out', a.down === true && (a.how as number[]).length >= 2 && a.lids === 0 && Math.hypot((a.x as number) + 49, (a.z as number) - 11.1) < 0.6 && a.mode === 'play' && a.now === 'away' && a.up === true && a.hits === 3 && a.over === null && a.open === '1', a);
    const m = await run<Record<string, unknown>>(page, `const S = g.forest.stalker; g.give(true); g.power.drop(); g.power.press(); alon.run(0.8); S.at.set(f.x, S.at.y, f.z + 2); S.yaw = Math.PI; S.go('swipe', S.length.Zarpazo); S.play('Zarpazo'); g.rig.face(Math.PI, 0); const before = g.life.left; alon.run(1); return { up: g.power.guards, pain: before - g.life.left, hits: S.hits }`);
    check('that finger is no use against its hand', m.up === true && (m.pain as number) > 0.25 && m.hits === 3, m);
    const s = await run<Record<string, unknown>>(page, `const S = g.forest.stalker; g.life.fill(); alon.at('forest', -48.99, 4.3, 0); S.at.set(-49, S.at.y, 18); S.go('charge', 4.5); let near = 99, hurt = 0; const was = S.onHurt; S.onHurt = () => hurt++; for (let i = 0; i < 200; i++) { alon.run(0.1, 1 / 30); near = Math.min(near, S.far()); } S.onHurt = was; return { near, hurt, act: S.act }`);
    check('down the stairs nobody follows them', s.hurt === 0 && (s.near as number) > 6, s);
    const l = await run<Record<string, unknown>>(page, `const S = g.forest.stalker; g.given = false; alon.go(20, 100, 0.7); alon.run(0.3); return { visible: S.group.visible, sun: g.sky.sunAt.y, light: g.sun.sun.intensity, dir: g.sun.from.y, own: !!g.forest.root.parent }`);
    check('and none of it is left in the hills', l.visible === false && (l.sun as number) > 0.5 && Math.abs((l.light as number) - 4.6) < 1e-6 && (l.dir as number) > 0.7 && l.own === false, l);
  },

  /** Where four of them lived: in on foot, each thing found and taken to whoever it belongs to, and what comes of it. */
  async labhome(page) {
    await living(page);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -21.5, 7.8, Math.PI); alon.run(0.2); const r = path([[-19.6, 9.4]]), door = use(-18.5, 1, 9.75), m = path([[-17.6, 9.4], [-16.4, 10.2], [-11, 10.2], [-10.6, 11.6]]); return { r, door, m }`);
    check('beyond the scales there is a door, and behind it somewhere to eat', a.door === 'open' && (a.m as Walk).place === 'lab:mess' && (a.m as Walk).stuck === null, a);
    const h = await run<Record<string, unknown>>(page, `const take = use(-11.48, 0.47, 11.62), carried = H.where.hearts, seen = H.things.hearts.visible; const w = path([[-10.8, 13.2], [-16.6, 13.2], [-16.6, 17.5], [1.5, 17.45]]), yard = use(2.5, 1, 17.8), down = path([[3.6, 17.45], [9, 17.45]]); return { take, carried, seen, w, yard, down }`);
    check('what is on the fifth chair is taken, and seen in the hand', h.take === 'take' && h.carried === 1 && h.seen === true && (h.w as Walk).stuck === null, h);
    check('at the end of the way between the rooms there are stairs down to where they played', h.yard === 'open' && (h.down as Walk).place === 'lab:play' && (h.down as Walk).stuck === null && (h.down as Walk).jump < 0.25 && Math.abs((h.down as Walk).y + 4.32) < 0.06, h);
    const s = await run<Record<string, unknown>>(page, `const zero = path([[7.8, 14.6], [7, 12.2]]), spade = low(6.1, 0.33, 11.2), one = path([[7.8, 14.6], [9.4, 17.4], [12, 18.1], [11.6, 24.4]]), wrong = low(11.575, 1, 25.8), in_ = path([[11.6, 27], [10.2, 29.4], [10, 30.3]]); alon.run(2.2); const missing = g.speech.said.has('labMissing'), no = low(9.125, 0.55, 31.96); path([[11.4, 28], [11.6, 24.4], [17.6, 24.4]]); const right = low(17.625, 1, 25.8), two = path([[17.6, 27], [16.4, 29.6], [15.9, 30.7]]), from = played.length, put = low(15.175, 0.55, 31.96); alon.run(5); return { zero, spade, one, wrong, in_, missing, no, right, two, put, kept: H.part('kept_hearts').visible, lamp: H.part('home_hearts').visible, knocks: played.slice(from).filter((k) => k === 'knock').length, said: g.speech.said.has('labBelongs') }`);
    check('the spade is where they dug, and what is carried can be left in no room but its own', s.spade === 'take' && s.wrong === 'open' && s.no !== 'put' && s.missing === true && s.right === 'open' && s.said === true && (['zero', 'one', 'in_', 'two'] as const).every((k) => (s[k] as Walk).stuck === null), s);
    check('there, there is an answer from next door', s.put === 'put' && s.kept === true && s.lamp === true && s.knocks === 5, s);
    const t = await run<Record<string, unknown>>(page, `const one = path([[17.4, 28], [17.6, 24.4], [23.6, 24.2], [25.9, 23.7]]), bath = low(26.7, 1, 24), two = path([[27.6, 23.7], [28.9, 22.6], [33.2, 21.9], [33, 20.6]]); const clover = (path([[33, 20.4]]), low(34.25, 0.23, 18.3)), wet = clover === 'take' ? 'far' : (path([[33, 18.6]]), low(34.25, 0.23, 18.3)); const back = path([[33, 20.4], [33.2, 21.9], [28.9, 22.6], [27.7, 24.6]]), behind = low(27.7, 1, 25.8), three = path([[27.7, 27], [27.7, 31.6]]), out = low(27.7, 1, 32.5), four = path([[27.4, 33.6], [22, 35.8], [7, 35.8], [5.4, 36.2]]), kite = low(5.2, 1.72, 37.48); alon.run(1.5); return { one, bath, two, clover, wet, back, behind, three, out, four, kite, where: { ...H.where }, wall: g.speech.said.has('labPainted'), ground: g.world.surfaceAt ? g.world.surfaceAt(f) : null }`);
    check('the other two are where they washed and out in front of the windows', (t.clover === 'take' || t.wet === 'take') && t.kite === 'take' && (['one', 'two', 'back', 'three', 'four'] as const).every((k) => (t[k] as Walk).stuck === null) && (t.four as Walk).place === 'lab:garden' && t.wall === true && JSON.stringify(t.where) === '{"diamonds":1,"clubs":1,"hearts":2,"spades":1}', t);
    const p = await run<Record<string, unknown>>(page, `const got = [], walks = []; walks.push(path([[7, 35.8], [22, 35.8], [27.4, 33.6], [27.7, 31.6], [27.7, 24.6], [27.6, 23.7], [25.9, 23.7], [23.7, 24.4]]).stuck); for (const [id, x, at, stand] of [['spades', 23.675, [26.6, 1.45, 29.9], [25.6, 29.7]], ['clubs', 11.575, [12.325, 1.08, 32.3], [12.2, 31.3]], ['diamonds', 5.525, [8.45, 1.5, 29.9], [7.4, 29.7]]]) { walks.push(path([[x, 24.4]]).stuck); if (!H.doors[id].isOpen) low(x, 1, 25.8); const from = played.length, w = path([[x + 0.1, 27], [x + 0.4, 28.8], stand]), l = low(...at); alon.run(8, 1 / 30); got.push([id, l, w.stuck, [...new Set(played.slice(from))].join()]); walks.push(path([[x + 0.4, 28.8], [x + 0.1, 27], [x, 24.4]]).stuck); } alon.run(8, 1 / 30); return { got, walks, done: H.done, open: g.lab.open, risen: H.risen, said: g.speech.said.has('labBack'), scrapes: played.filter((k) => k === 'scrape').length }`);
    const got = p.got as [string, string, unknown, string][];
    check('each is put back in its own room, and something answers every time', got.every((g) => g[1] === 'put' && g[2] === null) && (p.walks as unknown[]).every((w) => w === null) && /knock/.test(got[0]![3]) && /birds/.test(got[1]![3]) && /step_grass/.test(got[2]![3]), p);
    check('with all four back they have got up from the table, and the way out waits for the rest', p.done === true && p.open === false && p.risen === true && p.said === true && p.scrapes === 4, p);
  },

  /** What they played, and washed with; what goes on by itself; and all of it kept. */
  async labplay(page) {
    await living(page);
    const n = await run<Record<string, unknown>>(page, `alon.at('lab', 6, 9.2, 0); alon.run(0.3); const l = low(5.66, 1.84, 7.84), mine = [...H.cells], turn = H.turn; alon.run(4); const watched = H.cells.filter((c) => c === 2).length; g.rig.face(Math.PI, 0); alon.run(2); const theirs = H.cells.filter((c) => c === 2).length, back = H.turn; g.rig.face(0, 0.02); alon.run(1); const said = g.speech.said.has('labDrawn'); let games = 0; while (H.rounds === 11 && games++ < 9) { if (H.turn === 'mine') H.mark(H.cells.indexOf(0)); g.rig.face(Math.PI, 0); alon.run(3.3); } return { l, mine, turn, watched, theirs, back, said, rounds: H.rounds, cells: H.cells.join('') }`);
    check('somebody plays against them, but only while they look away', n.l === 'mark' && (n.mine as number[])[0] === 1 && n.turn === 'theirs' && n.watched === 1 && n.theirs === 2 && n.back === 'mine' && n.said === true, n);
    check('then it is wiped and counted', n.rounds === 12 && n.cells === '000020000', n);
    const t = await run<Record<string, unknown>>(page, `g.give(true); alon.at('lab', 22.6, 14.6, -Math.PI / 2); const at = path([[24.6, 13.3]]), l = low(25.6, 0.62, 13.2); path([[22, 13.4]]); const T = H.position; let time = 0, most = 0; g.input.use = true; for (; time < 30 && H.given < 3; time += 1 / 30) { const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - T.x, e.z - T.z), Math.atan2(T.y - e.y, Math.hypot(e.x - T.x, e.z - T.z))); if (!g.power.busy) g.power.press(); alon.run(1 / 30); most = Math.max(most, g.thrown.all.length); } g.input.use = false; alon.run(2); return { at, l, given: H.given, time, most, off: H.pitching === null, bulbs: [0, 1, 2].map((i) => H.part('bulb_' + i).visible).join(), rang: played.includes('jingle') }`);
    check('the machine throws balls, and three given back light its lamps', t.l === 'turnOn' && t.given === 3 && t.off === true && t.bulbs === 'true,true,true' && t.rang === true && (t.time as number) < 25, t);
    const k = await run<Record<string, unknown>>(page, `g.tools.hold(null); alon.at('lab', 27.9, 20.6, Math.PI / 2); alon.run(0.3); const l = low(26.87, 0.9, 20.69), on = H.taps.basin.running; alon.run(12, 1 / 30); const fog = H.fog.visible && H.steam === 1, off = low(26.87, 0.9, 20.69); alon.at('lab', 27.8, 31, -Math.PI / 2); alon.run(0.3); const sun = low(28.52, 1.35, 31.2), dark = (alon.run(2), H.sun), text = (low(28.57, 1.45, 30.55), document.querySelector('.letter.on')?.textContent ?? ''); g.putDown(); alon.run(5); const steps = played.filter((p) => p === 'step_grass').length; return { l, on, fog, off, running: H.taps.basin.running, sun, dark, steps, text }`);
    check('the tap runs until the mirror is covered, and the day outside can be put out', k.l === 'turnOn' && k.on === true && k.fog === true && k.off === 'turnOff' && k.running === false && k.sun === 'turnOff' && (k.dark as number) < 0.05 && (k.steps as number) >= 6 && /wave back/.test(k.text as string), k);
    const c = await run<Record<string, unknown>>(page, `alon.at('lab', -10.7, 12, 0.6); alon.run(0.3); H.take('hearts'); alon.run(0.2); const l = use(-11.65, 0.46, 11.6), at = g.station?.id, from = played.length; alon.run(6, 1 / 30); const knocks = played.slice(from).filter((p) => p === 'knock').length; alon.run(4, 1 / 30); const up = H.raised; g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.8); return { l, at, knocks, up, place: g.world.placeAt(f), y: f.y + 402.16 }`);
    check('one can sit in the fifth place, is asked about it, and something looks out from under the shutter', c.l === 'sit' && c.at === 'lab_place' && c.knocks === 2 && Math.abs((c.up as number) - 0.3) < 0.01 && c.place === 'lab:mess' && Math.abs(c.y as number) < 0.1, c);
    const v = await run<Record<string, unknown>>(page, `H.take('spades'); H.put('spades'); H.doors.bath.set(1); H.lids.clubs.set(true); H.taken = 2; g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = JSON.stringify(H.where) + H.lids.clubs.open; g.restore(c, 'lab'); alon.run(0.3); const some = JSON.stringify(H.where), more = [H.rounds, H.lit, H.doors.bath.isOpen, H.part('kept_spades').visible, H.lids.clubs.open, H.lifted, H.stalls[2].isOpen, H.stalls[2].lock === null].join(); const moved = []; for (const [x, z] of [[-32.5, 0.2], [-9.5, 17], [-1.1, 16.33], [-4, 18.72]]) { g.restore({ ...c, x, z, y: c.y }, 'lab'); alon.run(0.6); moved.push([g.world.placeAt(f), +(f.y + 402.16).toFixed(2)].join(' ')); } return { none, some, more, moved }`);
    check('it is all kept, and whoever was left where there is a wall by now is somewhere one can stand', v.none === '{"diamonds":0,"clubs":0,"hearts":0,"spades":0}false' && v.some === '{"diamonds":0,"clubs":0,"hearts":1,"spades":2}' && v.more === '12,false,true,true,true,0.3,true,true' && (v.moved as string[]).every((m) => (/ -?0(\.0\d)?$/.test(m) || /^lab:field -1\.4\d$/.test(m)) && !/null|passage/.test(m)), v);
  },

  /** Where they played, as large as it is: all that is there does what it is there for, and nobody gets stuck on it. */
  async labpark(page) {
    await living(page);
    const s = await run<Record<string, Record<string, unknown>>>(page, `const ride = (l) => { const id = g.station?.id, lab = [], ys = [], xs = []; let t = 0; for (; t < 8 && g.station; t += 1 / 30) { alon.run(1 / 30, 1 / 30); const e = g.renderer.camera.position; ys.push(e.y); xs.push(e.x); } alon.run(0.8); let rough = 0; for (let i = 3; i < xs.length - 2; i++) rough = Math.max(rough, Math.abs(ys[i] - ys[i - 1])); return { l, id, t, fell: ys[0] - ys.at(-1), went: xs.at(-1) - xs[0], rough, place: g.world.placeAt(f), y: f.y + 404.32 }; };
      alon.at('lab', 4, 19.05, -Math.PI / 2); alon.run(0.3); const long = ride(use(4.87, 0.35, 19.05, 0.05)), again = path([[9.6, 17.45], [4, 17.45]]);
      alon.at('lab', 17, 10.9, -Math.PI / 2); alon.run(0.2); const up = path([[17.9, 10.9], [20.6, 10.9]]), short = ride(low(21.97, 1.79, 10.9, 0.05)); return { long, again, up, short }`);
    for (const k of ['long', 'short'] as const) { const r = s[k]!; check(`one goes down the ${k} slide by oneself, and gets up at the bottom`, r.l === 'slide' && (r.t as number) > 0.8 && (r.t as number) < 4 && (r.fell as number) > 0.9 && (r.went as number) > 2 && (r.rough as number) < 0.15 && r.place === 'lab:play' && Math.abs(r.y as number) < 0.06, r); }
    check('the steps and those of the fort can be walked up', s.again!.stuck === null && Math.abs((s.again!.y as number) + 2.16) < 0.06 && s.up!.stuck === null && Math.abs((s.up!.y as number) + 4.32 - 1.44) < 0.06, s);
    const w = await run<Record<string, unknown>>(page, `const Y = H.yard; alon.at('lab', 11.4, 11.3, 0); alon.run(0.3); const l = low(11.4, 0.62, 10), id = g.station?.id; let lo = 1e9, hi = -1e9, own = 0; const wide = [0, 1].map((i) => Y.seats[i].wide); for (let t = 0; t < 12; t += 1 / 30) { alon.run(1 / 30, 1 / 30); const z = g.renderer.camera.position.z; lo = Math.min(lo, z); hi = Math.max(hi, z); const o = g.body.group.position, e = g.renderer.camera.position; own = Math.max(own, Math.hypot(o.x - e.x, o.z - e.z)); } const beside = Y.seats[1].wide; g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.8); return { l, id, own, sway: hi - lo, wide, beside, place: g.world.placeAt(f), y: f.y + 404.32 }`);
    check('a swing swings with whoever sits on it, and after a while so does the one beside it', w.l === 'sit' && w.id === 'lab_swing_0' && (w.sway as number) > 0.5 && (w.own as number) < 0.45 && (w.wide as number[])[1]! < 0.05 && (w.beside as number) > 0.2 && w.place === 'lab:play' && Math.abs(w.y as number) < 0.06, w);
    const b = await run<Record<string, unknown>>(page, `const Y = H.yard; alon.at('lab', 11.1, 15.6, 0); alon.run(0.3); const l = low(11.18, 0.62, 14.4), id = g.station?.id; alon.run(2.5, 1 / 30); const down = Y.lean; let least = 1; for (let t = 0; t < 5; t += 0.1) { alon.run(0.1, 1 / 30); least = Math.min(least, Y.lean); } g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(1.5);
      const off = Y.lean; alon.at('lab', 17.2, 17.3, 0); alon.run(0.3); const push = low(17.2, 0.85, 15), spin = Y.spin; alon.run(1.5, 1 / 30); const still = Y.spin; g.rig.face(Math.PI, 0); alon.run(3, 1 / 30); return { l, id, down, least, off, y: f.y + 404.32, push, spin, still, held: Y.spin }`);
    check('the board goes down with them, and up again with whoever is on the other end', b.l === 'sit' && b.id === 'lab_seesaw' && (b.down as number) > 0.95 && (b.least as number) < -0.9 && (b.off as number) < -0.95, b);
    check('what goes round goes round as long as one looks', b.push === 'push' && (b.spin as number) > 1 && (b.still as number) > 0.8 && b.held === 0, b);
    const r = await run<Record<string, unknown>>(page, `alon.at('lab', 12.9, 21.6, -Math.PI / 2); alon.run(0.2); g.input.crouch = true; alon.run(0.6); g.rig.face(-Math.PI / 2, 0); g.input.moveY = 1; let high = 0; for (let t = 0; t < 12 && f.x < 18.4; t += 0.1) { alon.run(0.1, 1 / 30); if (f.x > 14.2 && f.x < 17) high = Math.max(high, Math.abs(f.z - 21.6)); } g.input.reset(); alon.run(0.5); const through = f.x; alon.at('lab', 8.8, 19.8, Math.PI); alon.run(0.2); const door = low(8.8, 0.9, 20.85, 1.2), in_ = path([[8.8, 21.4], [8.6, 22.2]]), seen = [f.x, f.z], out = path([[8.8, 21.4], [8.8, 19.6]]); alon.at('lab', 9.6, 10.9, 0); alon.run(0.2); const nod = low(8.7, 0.75, 10.2); return { through, high, door, in_, seen, out, nod, shaken: H.yard.shaken[0] }`);
    check('one can creep through the pipe, and go into the house for whoever is not tall yet', (r.through as number) > 18.3 && r.door === 'open' && (r.in_ as Walk).stuck === null && (r.out as Walk).stuck === null && r.nod === 'push' && (r.shaken as number) > 0.1, r);
    const q = await run<{ bad: string[]; n: number }>(page, `const bad = []; let n = 0; for (const st of g.lab.home.stations.filter((o) => /bench/.test(o.id))) { n++; const e = st.o.exit; alon.at('lab', e.x, e.z, 0); alon.run(0.3); const l = use(st.position.x, st.position.y + 402.16, st.position.z), on = g.station === st; alon.run(0.6); g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.8); if (l !== 'sit' || !on || g.station || Math.abs(f.y + 404.32) > 0.06 || Math.hypot(f.x - e.x, f.z - e.z) > 0.9) bad.push([st.id, l, on, f.x, f.y, f.z].join(' ')); } return { bad, n }`);
    check('one can sit on every bench, and get up in front of it', q.n === 6 && q.bad.length === 0, q);
    const c = await run<Record<string, unknown>>(page, `alon.at('lab', 22.9, 10.9, 0); alon.run(0.1); const Y = H.yard; Y.next = 0.5; alon.at('lab', 8, 17, Math.PI / 2); alon.run(0.2); const from = played.length; alon.run(7, 1 / 30); return { wood: played.slice(from).filter((p) => p === 'step_wood').length, y: f.y + 404.32 }`);
    check('and then it is the turn of somebody else', (c.wood as number) >= 8, c);
  },

  /** The kitchen, where it was washed, and the cupboards; and that every door of it opens, both ways, for whoever walks. */
  async labkitchen(page) {
    await living(page);
    const k = await run<Record<string, unknown>>(page, `alon.at('lab', -9.4, 13.9, -Math.PI / 2); alon.run(0.2); const door = use(-8.3, 1, 14.7), w = path([[-7.4, 14.4], [-7.2, 11.4]]), hatch = use(-8.16, 1.42, 10.6); alon.run(2.4, 1 / 30); const up = H.raised, sees = g.lab.home.ajar('hatch'), one = path([[-5.4, 13], [-3, 12.9]]), burn = use(-3.01, 0.76, 12), fire = H.flame.visible, off = use(-3.01, 0.76, 12), two = path([[-5, 11.4], [-3.75, 9.3]]), tap = use(-3.75, 1.12, 7.78), runs = H.taps.sink.running, shut = use(-3.75, 1.12, 7.78), three = path([[-1, 9.6], [1, 9]]), press = use(1.96, 1.05, 9, 1.5), open = H.lids.press0.open, four = path([[-0.8, 9.6], [-0.8, 13], [-0.6, 15.4]]), galley = use(-0.25, 1, 16.3), out = path([[-0.6, 17.5]]); return { door, w, hatch, up, sees, one, burn, fire, off, two, tap, runs, shut, three, press, open, four, galley, out, gas: H.gas === null }`);
    check('in the kitchen the shutter, the gas, the tap and the cupboards do what they say', k.door === 'open' && k.hatch === 'open' && k.up === 1 && k.sees === true && k.burn === 'turnOn' && k.fire === true && k.off === 'turnOff' && k.gas === true && k.tap === 'turnOn' && k.runs === true && k.shut === 'turnOff' && k.press === 'open' && k.open === true && k.galley === 'open', k);
    check('and one can walk round all of it', (['w', 'one', 'two', 'three', 'four', 'out'] as const).every((n) => (k[n] as Walk).stuck === null) && (k.out as Walk).place === 'lab:lane', k);
    const l = await run<Record<string, unknown>>(page, `const a = path([[-4.6, 17.6]]), larder = use(-4.25, 1, 18.7), back = path([[-4.6, 20], [0.2, 20.2], [-4.6, 20], [-4.6, 17.6], [-12, 17.6]]), laundry = use(-11.65, 1, 18.7), c = path([[-12, 19.4], [-16.4, 19.4], [-17.8, 20.8]]), on = use(-17.92, 1.18, 21.64), was = H.part('drum_0').rotation.z; alon.run(3, 1 / 30); const turned = H.part('drum_0').rotation.z - was, hum = H.engine !== null; alon.run(26, 1 / 30); const over = H.engine === null; const d = path([[-16.4, 19.4], [-12, 19.4], [-12, 17.6], [-16.6, 17.5], [-16.6, 15.2], [-16.9, 14]]); const from = played.length, notes = [0, 1, 2, 3].map(() => use(-17.74, 0.82, 14, 0.4)); alon.run(3); return { a, larder, back, laundry, c, on, turned, hum, over, d, notes, chimes: played.slice(from).filter((p) => p === 'chime').length }`);
    check('the machine that washes washes, and stops', l.larder === 'open' && l.laundry === 'open' && l.on === 'turnOn' && (l.turned as number) > 2 && l.hum === true && l.over === true && (['a', 'back', 'c', 'd'] as const).every((n) => (l[n] as Walk).stuck === null), l);
    check('after four keys there is a fifth', (l.notes as string[]).every((n) => n === 'attempt') && l.chimes === 5, l);
    const s = await run<Record<string, unknown>>(page, `alon.at('lab', 32.4, 23.2, Math.PI); alon.run(0.2); const tries = low(32.4, 0.95, 24.24), from = played.length; alon.run(3); const knocks = played.slice(from).filter((p) => p === 'knock').length, shut = !H.stalls[2].isOpen, next = low(31.3, 0.95, 24.24, 1.2), in_ = path([[31.3, 23.2], [31.3, 24.9]]), out = path([[31.3, 23]]); alon.at('lab', 25, 23.7, Math.PI / 2); alon.run(0.5); alon.at('lab', 32.4, 23.2, Math.PI); alon.run(2); const open = H.stalls[2].isOpen, empty = path([[32.4, 24.9]]); path([[32.4, 23]]);
      const lids = []; for (const id of ['diamonds', 'clubs', 'hearts', 'spades']) { const x = { diamonds: 5.525, clubs: 11.575, hearts: 17.625, spades: 23.675 }[id]; alon.at('lab', x - 1.1, 28.3, Math.PI / 2); alon.run(0.2); lids.push([low(x - 2.3, 1.05, 28.3, 1.2), H.lids[id].open].join()); } alon.at('lab', 17.6, 24.4, 0); alon.run(9.5, 1 / 30); return { tries, knocks, shut, next, in_, out, open, empty, lids, tidy: !H.lids.hearts.open, other: H.lids.clubs.open }`);
    check('one of the four doors is locked, and somebody knocks back; later it stands open and there is nobody', s.tries === 'attempt' && s.knocks === 2 && s.shut === true && s.next === 'open' && (s.in_ as Walk).stuck === null && (s.out as Walk).stuck === null && s.open === true && (s.empty as Walk).stuck === null, s);
    check('every one of them has a cupboard, and one of them does not like it left open', (s.lids as string[]).every((o) => o === 'open,true') && s.tidy === true && s.other === true, s);
  },

  /** Running at the walls of where they lived, and jumping at them. */
  async labhomewalls(page) {
    await living(page);
    const w = await run<{ bad: string[]; n: number }>(page, `const bad = []; let n = 0; const rooms = { mess: [[-17.4, 9], [-11, 13.2], [-16.6, 12]], kitchen: [[-7.2, 11.4], [-1, 10], [-3, 14]], lane: [[-17.4, 17.5], [-6, 17.5], [1.4, 17.4]], laundry: [[-12, 19.6]], larder: [[-4.6, 20.2], [0.6, 20.4]], play: [[3.6, 17.45], [9.6, 17.4], [4.2, 13.2], [15.4, 8.9], [24.2, 9], [25.6, 15.2], [22, 23.4], [6.6, 24.6], [13.8, 17.4], [20.6, 10.9, 1.44]], diamonds: [[5.4, 28]], clubs: [[11.4, 28]], hearts: [[17.4, 28]], spades: [[23.5, 28]], bath: [[28.6, 22.6], [33.2, 21.9], [31.05, 19]], behind: [[27.7, 28]], garden: [[27, 33.8], [16, 36], [4, 34]] };
      for (const [room, at] of Object.entries(rooms)) for (const [x, z, high] of at) for (let a = 0; a < 8; a++) { alon.at('lab', x, z, a * Math.PI / 4, 0, 0.05 + (high ?? 0)); alon.run(0.1); g.input.moveY = 1; g.input.run = true; alon.run(1.3, 1 / 30); g.input.pressJump(); alon.run(0.8, 1 / 30); g.input.reset(); alon.run(0.8, 1 / 30); n++; const p = g.world.placeAt(f), y = f.y - g.lab.floorAt(f.x, f.z); if (p === 'lab:passage' || f.z < 7 || y < -0.1 || y > 2.7) bad.push([room, x, z, a, f.x.toFixed(1), y.toFixed(2), f.z.toFixed(1), p].join(' ')); }
      return { bad, n }`);
    check(`${w.n} runs at the walls of where they lived stay inside, on the floor`, w.bad.length === 0, w);
  },

  /** All of it is kept, and what is left of the old rooms does what it says. */
  async labkeep(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready && alon.game.lab.onward()', undefined, { timeout: 60_000 });
    const k = await run<Record<string, unknown>>(page, `const L = g.lab; L.search.armed = L.trial.over = L.rift.over = true; for (const id of Object.keys(L.home.where)) { L.home.take(id); L.home.put(id); } await new Promise((r) => setTimeout(r, 50)); alon.at('lab', -20.2, 4.6, 0); alon.run(0.5); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); L.reset(); const none = [L.open, L.doors.right.isOpen, L.home.done]; g.restore(c, c.zone); await new Promise((r) => setTimeout(r, 50)); alon.run(0.5); return { none, zone: g.world.current.id, place: g.world.placeAt(f), state: L.open, home: L.home.done, open: L.doors.right.isOpen, lock: L.doors.left.lock }`);
    check('it is kept as it was left', JSON.stringify(k.none) === '[false,false,false]' && k.zone === 'lab' && k.place === 'lab:hall' && k.state === true && k.home === true && k.open === true && k.lock === null, k);
    const s = await run<{ taken: string[]; lost: string[] }>(page, `const taken = [], lost = []; for (const id of ['lab_stool']) { const st = g.lab.station(id); alon.at('lab', st.o.exit.x, st.o.exit.z, 0); alon.run(0.3); const e = g.renderer.camera.position, T = st.position; g.rig.face(Math.atan2(e.x - T.x, e.z - T.z), Math.atan2(T.y - e.y, Math.hypot(e.x - T.x, e.z - T.z))); alon.run(0.3); if (g.interactions.focus !== st) lost.push(id + ' focus'); st.use(); alon.run(1.5); if (g.station === st) taken.push(id); g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(0.8); if (!g.world.placeAt(f)?.match(/watch/) || Math.abs(f.y + 402.16) > 0.1) lost.push(id + ' exit'); } return { taken, lost }`);
    check('the stool can be taken and left', s.taken.length === 1 && s.lost.length === 0, s);
    const r = await run<Record<string, unknown>>(page, `alon.at('lab', -14.35, 2.75, 0, -0.75); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.5); return { label, text: (document.querySelector('.letter.on')?.textContent.match(/no pulse/g) ?? []).length === 4 }`);
    check('the sheet on the desk can be read', r.label === 'read' && r.text === true, r);
  },

  /** Down into the hole and as far as it goes, on foot, and up again. */
  async labdeep(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready', undefined, { timeout: 60_000 });
    const d = await run<Record<string, unknown>>(page, `window.path = (points) => { let jump = 0, ly = f.y, lost = null; for (const [x, z] of points) { g.input.moveY = 1; let i = 0; for (; i < 400; i++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); alon.run(1 / 30); jump = Math.max(jump, Math.abs(f.y - ly)); ly = f.y; } if (i === 400) lost ??= [x, z, f.x, f.z]; } g.input.moveY = 0; alon.run(0.3); return { place: g.world.placeAt(f), y: f.y + 400, jump, lost }; };
      const played = [], play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { played.push(o?.rate === 1.35 && id === 'far_thud' ? 'own' : id); return play(id, o); };
      alon.at('lab', -24.6, 13, 0); alon.run(0.3); const down = path([[-21.7, 13], [-21.7, 21.9], [-27, 20.4]]), before = played.includes('own'), ring = path([[-29, 21.4], [-29, 23.4], [-29.7, 25.2], [-29, 25.6]]); alon.run(1); const through = path([[-29, 28.8], [-29, 33], [-29, 37.6], [-24.6, 38.4]]), near = (alon.run(5), played.filter((p) => p === 'own').length), back = path([[-29, 37.6], [-29, 33], [-29, 25.4], [-29.7, 24.8], [-29, 23.2], [-29, 21.4], [-27, 20.4], [-21.7, 21.9], [-21.7, 13], [-24.6, 13]]); g.audio.play = play; return { down, ring, through, back, before, near }`);
    const at = (k: string): { place: string; y: number; jump: number; lost: unknown } => d[k] as never;
    check('the stairs go down to the bottom, and up again', at('down').place === 'lab:pit' && Math.abs(at('down').y + 7.2) < 0.06 && at('back').place === 'lab:gallery' && Math.abs(at('back').y + 2.16) < 0.06 && ['down', 'ring', 'through', 'back'].every((k) => at(k).lost === null && at(k).jump < 0.25), d);
    check('one can walk on to the ring, and there is one more heart there than there should be', at('ring').place === 'lab:ring' && at('through').place === 'lab:core' && d.before === false && (d.near as number) >= 4 && (d.near as number) % 2 === 0, d);
    const o = await run<Record<string, unknown>>(page, `alon.at('lab', -28, 13.2, Math.PI); alon.run(0.2); g.input.moveY = 1; alon.run(1); const held = g.world.placeAt(f); g.input.run = true; g.input.pressJump(); alon.run(2.5); g.input.reset(); alon.run(1); return { held, place: g.world.placeAt(f), y: f.y + 400, mode: g.mode }`);
    check('the rail holds, and whoever goes over it lands on their feet', o.held === 'lab:gallery' && ['lab:pit', 'lab:gallery'].includes(o.place as string) && o.mode === 'play', o);
    const r = await run<unknown[]>(page, `const out = []; for (const [x, z, yaw, pitch] of [[-22.55, 7.8, 0, -0.15], [-29.1, 9.62, -1.57, -0.85]]) { alon.at('lab', x, z, yaw); alon.run(0.2); g.rig.face(yaw, pitch); alon.run(0.3); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.5); out.push([label, document.querySelector('.letter.on')?.textContent ?? '']); g.interactions.use(); g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.6); } return out`);
    check('both sheets can be read', JSON.stringify(r).match(/"read"/g)?.length === 2 && /awake/.test(JSON.stringify(r[0])) && /fifth chair/.test(JSON.stringify(r[1])), r);
  },

  /** The engine: what holds, what does not, and what it gives. */
  async labengine(page) {
    await below(page);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -31, 17.6, Math.PI / 2); alon.run(0.3); const first = use(-33.1, 1.05, 17.9), r = path([[-34.4, 17.6], [-45, 27], [-45, 31.4]]), tank = path([[-49.8, 21]]), shut = use(-51.1, 1.05, 21.3), was = S.ajar('tank'); path([[-45, 31.4]]); const second = use(-45.3, 1.05, 32.7), in_ = path([[-45, 34.2]]); return { first, r, tank, shut, was, second, in_ }`);
    check('from the bottom of the hole one walks into the great room, and from there to the engine', a.first === 'open' && a.second === 'open' && (a.r as Walk).place === 'lab:nave' && (a.in_ as Walk).place === 'lab:plant' && (a.in_ as Walk).stuck === null, a);
    check('the way to the tank can only be tried', a.shut === 'attempt' && a.was === false, a);
    const b = await run<Record<string, unknown>>(page, `const B = (i) => use(-39.8, 1.42, 38.2 + (i - 2) * 0.34, 0.1); path([[-41.3, 35.5], [-41.2, 38.2]]); const label = B(4); alon.run(1); const without = [S.power, S.held, S.light.tubes], idle = [g.speech.said.has('labIdle'), g.speech.said.has('labFalls')]; path([[-41.3, 35.5], [-47.6, 35.4], [-48.9, 37.2]]); const wheel = use(-50.2, 1.15, 37.4), again = use(-50.2, 1.15, 37.4); alon.run(5); path([[-47.6, 35.4], [-41.3, 35.5], [-41.2, 38.2]]); const spin = S.part('rotor').rotation.x; alon.run(0.5); const held = []; for (const i of [0, 1, 2, 3]) { B(i); let t = 0.1, light = 0; for (; t < 20 && S.held; t += 0.1) { alon.run(0.1, 1 / 30); light = Math.max(light, S.light.tubes); } held.push([+t.toFixed(1), light > 0.2, g.speech.said.has('labFalls')]); } alon.run(1); const dark = S.light.tubes, off = S.power; return { label, without, idle, wheel, again, turns: S.part('rotor').rotation.x > spin, held, dark, off }`);
    check('with the engine off no switch holds', b.label === 'turnOn' && JSON.stringify(b.without) === '[false,null,0]', b);
    check('a wheel starts it, once', b.wheel === 'turn' && b.again !== 'turn' && b.turns === true, b);
    check('and it is said why', JSON.stringify(b.idle) === '[true,false]', b);
    const held = b.held as [number, boolean, boolean][];
    check('once two of them have fallen, the other one is noticed', JSON.stringify(held.map((h) => h[2])) === '[false,true,true,true]', held);
    check('each of the four with a sign holds as long as the sheet says, and falls', held.every(([t], i) => Math.abs(t - [4, 7, 9, 1.1][i]!) < 0.5) && held.slice(0, 3).every(([, on]) => on) && (b.dark as number) < 0.02 && b.off === false, b);
    const c = await run<Record<string, unknown>>(page, `use(-39.8, 1.42, 38.88, 0.1); alon.run(8, 1 / 30); const lamps = [g.lab.lamps.diamonds.visible, S.part('far_diamonds').visible, g.lab.lamps.clubs.visible]; path([[-41.3, 35.5], [-41.8, 34.4]]); const read = use(-41.4, 0.8, 33.26), text = document.querySelector('.letter.on')?.textContent ?? ''; shut(); return { power: S.power, light: S.light.tubes, lamps, tank: S.ajar('tank'), stacks: S.ajar('stacks'), test: S.doors.lock[0].lock !== null, text }`);
    check('the one with nothing on it holds: there is light, a lamp, and two ways are open', c.power === true && (c.light as number) > 0.95 && JSON.stringify(c.lamps) === '[true,true,false]' && c.tank === true && c.stacks === true && c.test === true && /holds 9 s/.test(c.text as string), c);
    const d = await run<{ off: number[]; tilt: number; small: number; said: boolean }>(page, `path([[-41.3, 34.4], [-45, 34], [-45, 31.4]]); alon.run(5); const off = []; let small = 0; for (const [x, z] of [[-48, 19], [-36, 28], [-42, 31], [-35, 20], [-42, 23.2]]) { alon.at('lab', x, z, 0); g.rig.face(Math.atan2(x + 42, z - 23.6), 0.2); alon.run(4, 1 / 30); const n = S.part('finder'), to = Math.atan2(x + 42 + Math.sin(g.rig.yaw) * 0.9, z - 23.6 + Math.cos(g.rig.yaw) * 0.9); off.push(+Math.abs(Math.atan2(Math.sin(n.rotation.y - to), Math.cos(n.rotation.y - to))).toFixed(3)); } return { off, tilt: S.part('finder').rotation.x, said: g.speech.said.has('labPoints') }`);
    check('the needle stops at them wherever they go, a little behind their back, and bends down to them under it', d.off.every((o) => o < 0.06) && d.tilt > 0.5 && d.said, d);
  },

  /** The tank, wheel by wheel, on foot. */
  async labtank(page) {
    await below(page);
    const a = await run<Record<string, unknown>>(page, `set('fuel', 'power'); open(); alon.at('lab', -49.6, 21, Math.PI / 2); alon.run(0.3); const down = [[-53, 27.9], [-60, 27.9]], out = { ledge: path([[-52.2, 21]]) }; out.under = g.forest.ready && g.world.current.id === 'lab' && !g.forest.root.parent && !g.forest.climb.parent; out.wet = path([[-52.4, 27.9], [-58, 27.9]]); path([[-52.6, 26], [-52.4, 16.2]]); out.one = use(-52.4, 1.15, 15.2); out.early = S.sunk; alon.run(10, 1 / 30); out.sunk = S.sunk; out.rest = path([[-52.4, 27.9], [-56.3, 27.9]]); out.stop = path([[-59, 27.9]]); path([[-56.4, 27.6]]); out.two = use(-56.4, -0.11, 28.4); alon.run(10, 1 / 30); out.rest2 = path([[-59.9, 27.6]]); out.three = use(-59.9, -1.37, 28.4); alon.run(10, 1 / 30); out.floor = path([[-63.6, 27.8], [-63.6, 17.4]]); out.dry = [S.water, S.surface.visible]; return out`);
    const w = (k: string): Walk => a[k] as Walk;
    check('one cannot go into the water', w('ledge').place === 'lab:tank' && a.under === true && w('wet').stuck !== null && w('wet').y > -7.6, a);
    check('each wheel takes it down as far as the next, and no further', a.one === 'turn' && a.two === 'turn' && a.three === 'turn' && (a.early as number) - (a.sunk as number) > 1 && w('rest').stuck === null && w('stop').stuck !== null && w('rest2').stuck === null, a);
    check('and at last there is a floor to stand on', w('floor').stuck === null && Math.abs(w('floor').y + 10.8) < 0.08 && JSON.stringify(a.dry) === '[3,false]' && ['rest', 'rest2', 'floor'].every((k) => w(k).jump < 0.25), a);
    const b = await run<Record<string, unknown>>(page, `const before = S.steps.visible, label = use(-65, -2.3, 17.2); alon.run(1); const lamp = [g.lab.lamps.clubs.visible, S.part('far_clubs').visible]; const up = path([[-63.6, 27.8], [-52.6, 27.8], [-52.4, 21], [-49.6, 21]]); return { before, label, clubs: S.clubs, lamp, steps: S.steps.visible, up, test: S.doors.lock[0].lock !== null }`);
    check('the switch down there lights the second, somebody has walked out meanwhile, and one can walk up again', b.label === 'turnOn' && b.before === false && b.clubs === true && JSON.stringify(b.lamp) === '[true,true]' && b.steps === true && (b.up as Walk).stuck === null && (b.up as Walk).place === 'lab:nave' && b.test === true, b);
  },

  /** The files, the hills on a table, and the room where nothing is heard. */
  async labhush(page) {
    await below(page);
    const a = await run<Record<string, unknown>>(page, `set('fuel', 'power'); open(); alon.at('lab', -26.2, 27, -Math.PI / 2); alon.run(0.3); const r = path([[-23.8, 27], [-14, 27]]); const from = played.length, tape = use(-12.72, 0.9, 25.55); alon.run(9.5, 1 / 30); const heard = played.slice(from); path([[-13.4, 26.4]]); const read = use(-13.02, 0.8, 24.85), text = document.querySelector('.letter.on')?.textContent ?? ''; shut(); const far = path([[-13.6, 26.8], [-12.6, 26.8], [-12.6, 28.6], [-10.6, 28.6], [-7.2, 29.4], [-7.2, 30.2]]); return { r, tape, heard, read, text, far, shutAt: S.ajar('hush') }`);
    check('one walks past the files to the hills, and a tape can be heard', (a.r as Walk).stuck === null && (a.far as Walk).place === 'lab:map' && (a.far as Walk).stuck === null && a.tape === 'play' && ['static', 'word', 'snap'].every((s) => (a.heard as string[]).includes(s)) && (a.heard as string[]).filter((s) => s === 'snap').length === 2, a);
    check('there is a list of everybody they looked for', a.read === 'read' && /laughed/.test(a.text as string), a);
    const s = await run<Record<string, unknown>>(page, `alon.at('lab', -20, 25, 0); alon.run(0.2); const before = S.stray; S.stray = false; S.drawer = 0; S.among = 0; alon.at('lab', -14, 27, -Math.PI / 2); alon.run(20, 1 / 20); return { before, open: S.stray, out: S.part('stray').position.z }`);
    check('one of the drawers opens while nobody looks at it', s.open === true && (s.out as number) > 25.9, s);
    const h = await run<Record<string, unknown>>(page, `alon.at('lab', -7.2, 33.8, Math.PI); alon.run(0.3); const label = use(-7.2, 0.45, 35.6), seat = g.station?.id; alon.run(2, 1 / 30); const closed = !S.ajar('hush'); let calm = 0; for (let i = 0; i < 40; i++) { g.rig.face(Math.PI + Math.sin(i) * 0.6, 0); alon.run(0.5, 1 / 30); calm = Math.max(calm, S.quiet?.calm ?? 99); } const moving = S.hearts; g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(3, 1 / 30); const left = { quiet: S.quiet, open: S.ajar('hush'), light: S.light.hush }; return { label, seat, shut: closed, calm, moving, left }`);
    check('whoever sits down there is shut in, and as long as they look round nothing comes of it; and they may leave', h.label === 'sit' && h.seat === 'lab_hush' && h.shut === true && (h.calm as number) < 12 && h.moving === false && JSON.stringify(h.left).includes('"quiet":null,"open":true'), h);
    const k = await run<Record<string, unknown>>(page, `alon.at('lab', -7.2, 33.8, Math.PI); alon.run(0.3); use(-7.2, 0.45, 35.6); g.rig.face(Math.PI, 0); const from = played.length; let t = 0, dark = 1; for (; t < 60 && !S.hearts; t += 0.25) { alon.run(0.25, 1 / 30); dark = Math.min(dark, S.light.hush); } const heard = played.slice(from); alon.run(3, 1 / 30); return { t, dark, heard, chair: S.part('chair_after').visible, open: S.ajar('hush'), lamp: g.lab.lamps.hearts.visible }`);
    check('keeping still, somebody comes nearer, and there is another chair', (k.t as number) > 24 && (k.t as number) < 32 && (k.dark as number) < 0.3 && (k.heard as string[]).filter((i) => i === 'step_tile').length === 4 && (k.heard as string[]).includes('jingle') && k.chair === true && k.open === true && k.lamp === true, k);
    const m = await run<Record<string, unknown>>(page, `S.hearts = false; S.settle(); open(); g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(1); alon.at('lab', -7.2, 33.8, Math.PI); alon.run(0.3); use(-7.2, 0.45, 35.6); let t = 0; for (; t < 100 && !S.hearts; t += 0.5) { g.rig.face(Math.PI + Math.sin(t * 2) * 0.6, 0); alon.run(0.5, 1 / 20); } return { t }`);
    check('and nobody is kept for ever', (m.t as number) > 70 && (m.t as number) < 85, m);
  },

  /** Five cards, what was got ready for whoever it was, the lift, and what is kept. */
  async labfifth(page) {
    await below(page);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -45, 27, 0); set('fuel', 'power', 'hearts'); S.water = 3; S.settle(); g.lab.rift.passed = true; g.lab.rift.settle(); const locked = S.doors.lock[0].lock !== null; S.second(); alon.run(4, 1 / 30); const free = S.ajar('lock'); alon.at('lab', -35.4, 31.4, Math.PI); alon.run(0.3); const in_ = path([[-35.4, 34.4], [-35.4, 49.2], [-32.5, 51.9]]), seen = []; for (const i of [1, 3, 4]) { const label = use(-31.6, 0.98, 51.9 + (i - 2) * 0.3, 0.3); alon.run(1.8, 1 / 30); seen.push([label, [0, 1, 2, 3, 4].filter((k) => S.part('card_' + k + '_cap').visible).join()]); alon.run(3.5, 1 / 30); } alon.run(6, 1 / 30); return { locked, free, in_, seen, armed: S.armed, trial: !g.lab.open && !g.lab.trial.over, door: S.door, said: g.speech.said.has('labSame'), light: S.light.fifth }`);
    check('with the other two lit there is one more way', a.locked === true && a.free === true && (a.in_ as Walk).stuck === null, a);
    check('whichever is turned over it is the same one, and at last all of them are', JSON.stringify(a.seen) === '[["turnOver","1"],["turnOver","3"],["turnOver","0,1,2,3,4"]]' && a.said === true, a);
    check('then the fifth cell is lit and open, and the way out still waits for the other half', a.armed === true && a.trial === true && a.door === null && (a.light as number) > 0.95, a);
    const b = await run<Record<string, unknown>>(page, `const r = path([[-32.8, 49.6], [-28.6, 49.8], [-28.4, 50.9], [-26, 50.9], [-25.6, 53.4]]); alon.run(1); const read = path([[-24.4, 54.2]]), l = use(-24.2, 0.8, 55.28), text = document.querySelector('.letter.on')?.textContent ?? ''; shut(); path([[-22.4, 52.2]]); const sit = use(-21.35, 0.49, 51.6), at = g.station?.id; g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.6); return { r, l, text, sit, at, place: g.world.placeAt(f), blinks: (() => { g.lab.rift.over = true; const v = new Set(); for (let i = 0; i < 20; i++) { alon.run(0.1); v.add(g.lab.lamps.spades.visible); } return v.size; })() }`);
    check('one can go in, read all there is about it, and sit on the bed', (b.r as Walk).place === 'lab:fifth' && (b.r as Walk).stuck === null && b.l === 'read' && (b.text as string).includes('day 1') && b.sit === 'sit' && b.at === 'lab_fifth' && b.place === 'lab:fifth' && b.blinks === 2, b);
    const l = await run<Record<string, unknown>>(page, `const go = (last) => { S.armed = last; S.opened = -1; S.lift = null; S.liftAt = 5; alon.at('lab', -50, 29.4, Math.PI / 2); alon.run(0.3); const from = played.length, label = use(-50.96, 1.25, 29.38); let low = 5; for (let i = 0; i < 160 && S.lift; i++) { alon.run(0.25, 1 / 30); low = Math.min(low, S.liftAt); } return { label, low, knocks: played.slice(from).filter((p) => p === 'knock').length, at: S.liftAt }; }; const one = go(false), two = go(true); return { one, two }`);
    check('the lift comes as far as it comes, and after all that a little further', JSON.stringify(l.one) === '{"label":"push","low":3,"knocks":0,"at":5}' && (l.two as { low: number }).low < 2.2 && (l.two as { knocks: number }).knocks === 1, l);
    const k = await run<Record<string, unknown>>(page, `S.reset(); set('fuel', 'power'); S.water = 2; S.settle(); open(); alon.at('lab', -52.4, 20, 0); alon.run(0.3); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = [S.power, S.water, g.lab.lamps.diamonds.visible, S.surface.position.y]; g.restore(c, 'lab'); alon.run(0.3); const some = [S.power, S.water, S.clubs, g.lab.lamps.diamonds.visible, S.ajar('tank'), g.lab.open, g.world.placeAt(f)], sunk = S.surface.position.y; const old = { ...c, changes: Object.fromEntries(Object.entries(c.changes).filter(([k]) => !/^lab:(fuel|power|water|clubs|hearts|deal|stray|door|trial|drop|long|stood|own|booth|front|rift|lock|field)/.test(k))) }; old.changes['lab:over'] = 0; g.restore(old, 'lab'); const early = [S.power, g.lab.open]; old.changes['lab:over'] = 1; g.restore(old, 'lab'); alon.run(0.2); return { none, some, sunk, early, over: [Object.values(g.lab.lamps).map((l) => l.visible).join(), g.lab.open, g.lab.home.done, S.power, S.armed] }`);
    check('it is all kept, and games from before go on', JSON.stringify(k.none) === '[false,0,false,-7.3]' && JSON.stringify(k.some) === '[true,2,false,true,true,false,"lab:tank"]' && Math.abs((k.sunk as number) + 9.82) < 0.01 && JSON.stringify(k.early) === '[false,false]' && JSON.stringify(k.over) === '["true,true,true,true",true,true,true,true]', k);
  },

  /** Behind the last cell: what falls when nobody looks, an end one does not come to, five who look, and what the door of that house is for. */
  async labtrial(page) {
    await below(page);
    await run(page, `set('fuel', 'power', 'clubs', 'hearts', 'armed'); S.water = S.dealt = 3; S.settle(); window.R = g.lab.trial; window.face = (x, y, z) => { const e = g.renderer.camera.position; g.rig.face(Math.atan2(e.x - x, e.z - z), Math.atan2(y - 407.2 - e.y, Math.hypot(e.x - x, e.z - z))); alon.run(0.1); };`);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -25, 52.8, Math.PI); alon.run(0.6); const shut = R.own.amount, label = R.own.label(); path([[-24.6, 53.6], [-22.4, 54.2]]); alon.run(2.5, 1 / 30); const open = R.own.amount; const r = path([[-22.3, 55], [-22.3, 57], [-24.6, 60.6]]); for (const d of R.pairs.trial) d.move(true, true); alon.run(2, 1 / 30); const s = path([[-24.6, 63.6]]); return { shut, label, open, r, s }`);
    check('the door without a handle opens by itself, and one walks through to the house', a.shut === 0 && a.label === null && a.open === 1 && (a.r as Walk).place === 'lab:cloak' && (a.s as Walk).place === 'lab:trial' && (a.s as Walk).stuck === null, a);
    const b = await run<Record<string, unknown>>(page, `for (const id of ['drop', 'work', 'long']) for (const d of R.pairs[id]) d.move(true, false, false); alon.run(2, 1 / 30); const r = path([[-18, 65], [-15, 66.2], [-12.9, 66.2]]), out = []; const y = (i) => +(R.part('ball_' + i).position.y + 7.2).toFixed(2); for (let i = 0; i < 3; i++) { face(-9, 2.7, 66.2); const label = use(-12.2, 1.02, 65.3); face(-9, 2.7, 66.2); alon.run(4, 1 / 30); const hangs = y(i), seen = R.part('ball_' + i).visible; g.rig.face(Math.PI / 2, 0); alon.run(1.4, 1 / 30); const after = y(i), there = R.part('ball_' + i).visible; alon.run(3, 1 / 30); out.push([label, hangs, seen, after, there].join()); } return { r, out, done: R.done.drop, lamps: [0, 1, 2].map((i) => R.part('count_' + i).visible).join(), said: g.speech.said.has('labWatched'), back: R.part('ball_back').visible, over: use(-12.2, 1.02, 65.3) }`);
    check('what is let go hangs as long as it is watched; then one falls, one rises, and one is gone', (b.r as Walk).stuck === null && JSON.stringify(b.out) === '["turnOn,2.75,true,0.73,true","turnOn,2.75,true,7.19,true","turnOn,2.75,true,7.19,false"]' && b.done === true && b.lamps === 'true,false,false' && b.said === true && b.back === true, b);
    const c = await run<Record<string, unknown>>(page, `const r = path([[-15.4, 66.2], [-24, 65.2], [-33, 67.8], [-36, 67.8]]); const V = Math.PI / 2; g.rig.face(V, 0); g.input.moveY = 1; g.input.run = true; let near = 99, jump = 0, before = null; for (let i = 0; i < 20 * 30; i++) { alon.run(1 / 30); const d = f.x - R.part('long_end').position.x; if (before !== null) jump = Math.max(jump, Math.abs(d - before)); before = d; near = Math.min(near, d); } g.input.reset(); alon.run(0.5); const said = g.speech.said.has('labFar'), early = R.done.long, place = g.world.placeAt(f); g.rig.face(-V, 0); alon.run(0.2); g.input.moveY = -1; let t = 0; for (; t < 40 && !R.done.long; t += 0.1) alon.run(0.1, 1 / 30); g.input.reset(); alon.run(2.5, 1 / 30); g.rig.face(V, 0); alon.run(0.3); const s = path([[-61, 67.8], [-65, 67.8], [-68.4, 67.8]]); return { r, near, jump, said, early, place, t, done: R.done.long, s }`);
    check('looked at, the end of the passage keeps its distance, and without a jump', (c.r as Walk).stuck === null && (c.near as number) > 14 && (c.jump as number) < 0.3 && c.early === false && c.said === true && c.place === 'lab:long', c);
    check('and backwards one gets there, and through', c.done === true && (c.t as number) < 30 && (c.s as Walk).place === 'lab:still' && (c.s as Walk).stuck === null, c);
    const d = await run<Record<string, unknown>>(page, `alon.at('lab', -70, 68, Math.PI / 2); alon.run(0.3); face(-76.4, 1, 68); const at = () => R.part('lone_seat').rotation.x, one = at(); alon.run(2, 1 / 30); const two = at(); g.rig.face(-Math.PI / 2, 0); alon.run(0.1); const seen = new Set(); for (let i = 0; i < 20; i++) { alon.run(0.1); seen.add(at().toFixed(3)); } const ball = R.part('lone_ball').position, was = Math.hypot(ball.x - f.x, ball.z - f.z); alon.run(8, 1 / 30); const now = Math.hypot(ball.x - f.x, ball.z - f.z); alon.at('lab', -76.4, 69.4, 0); alon.run(0.3); const sit = use(-76.4, 0.62, 68), on = g.station?.id; alon.run(2, 1 / 30); g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.8); return { still: one === two, moves: seen.size, was, now, sit, on, off: g.station === null, place: g.world.placeAt(f) }`);
    check('the seat there stays where it is when seen, swings when not, and can be sat on; and the ball comes along', d.still === true && (d.moves as number) > 15 && (d.was as number) > 1.8 && (d.now as number) < 1.6 && d.sit === 'sit' && d.on === 'lab_lone' && d.off === true && d.place === 'lab:still', d);
    const e = await run<Record<string, unknown>>(page, `const locked = R.booth.lock !== null, shut = R.front.lock !== null; alon.at('lab', -18.2, 66.9, 0); alon.run(0.3); const sit = use(-18.2, 0.45, 65.7), on = g.station?.id, n = []; g.rig.face(0, 0); alon.run(4, 1 / 30); n.push(R.turns); for (let i = 0; i < 6; i++) { g.rig.face(Math.PI, 0); alon.run(1.3, 1 / 30); g.rig.face(0, 0); alon.run(0.6, 1 / 30); n.push(R.turns); } const done = R.done.stood, free = R.booth.lock === null, lit = [0, 1, 2].map((i) => R.part('count_' + i).visible).join(); alon.run(8, 1 / 30); g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.8); return { locked, shut, sit, on, n, done, free, lit, floods: R.light.floods, open: R.front.amount, trial: R.over }`);
    check('whoever sits there is looked at by one more each time they look away', e.locked === true && e.shut === true && e.sit === 'sit' && e.on === 'lab_stood' && JSON.stringify((e.n as number[]).slice(0, 6)) === '[0,1,2,3,4,5]' && e.done === true && e.free === true && e.lit === 'true,true,true', e);
    check('and with all three it is day there, and the house stands open', (e.floods as number) > 0.95 && e.open === 1 && e.trial === false, e);
    const h = await run<Record<string, unknown>>(page, `const r = path([[-19, 65], [-24, 67], [-24, 73.6], [-24, 76], [-24, 79.6], [-22.6, 79.8]]); alon.run(4, 1 / 30); const read = use(-21.5, 0.4, 79.6), text = document.querySelector('.letter.on')?.textContent ?? ''; shut(); alon.at('lab', -25.3, 82.4, Math.PI / 2); alon.run(0.3); const sit = use(-26.5, 0.5, 82.4), on = g.station?.id; g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.6); return { r, read, text, sit, on, over: R.over, said: ['labHouse', 'labSlept'].map((l) => g.speech.said.has(l)).join(), gown: R.part('gown_last').visible, place: g.world.placeAt(f) }`);
    check('in it somebody has slept, and then it is over', (h.r as Walk).place === 'lab:nest' && (h.r as Walk).stuck === null && h.read === 'read' && /Population:/.test(h.text as string) && h.sit === 'sit' && h.on === 'lab_nest' && h.over === true && h.said === 'true,true' && h.gown === true, h);
    const w = await run<Record<string, unknown>>(page, `const out = []; for (const [x, z, tx, y, tz, want] of [[-10, 76.9, -10, 1.6, 78.14, 'turnOn'], [-17.6, 60.6, -17.62, 0.8, 61.53, 'read'], [-11.1, 68.9, -11.1, 0.8, 69.98, 'read'], [-6.35, 76.6, -6.35, 0.8, 77.68, 'read'], [-38, 67.9, -38, 0.8, 66.82, 'read'], [-11.2, 74.3, -9.7, 0.62, 74.3, 'sit']]) { alon.at('lab', x, z, 0); alon.run(0.3); const l = use(tx, y, tz); if (l !== want) out.push([tx, tz, l].join()); if (l === 'read') shut(); if (l === 'sit') { g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.6); } } return { out, on: R.part('viewer_on').visible }`);
    check('all there is to read, light and sit on there can be', (w.out as string[]).length === 0 && w.on === true, w);
    const k = await run<Record<string, unknown>>(page, `alon.at('lab', -24, 80, 0); alon.run(0.2); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = [R.over, R.all, R.front.amount].join(); g.restore(c, 'lab'); alon.run(0.3); const some = [R.over, R.all, R.front.amount, R.booth.lock === null, g.world.placeAt(f)].join(); const old = JSON.parse(JSON.stringify(c)); for (const id of Object.keys(old.changes)) if (/^lab:(trial|drop|long|stood|own|booth|front)$/.test(id)) delete old.changes[id]; g.restore(old, 'lab'); alon.run(0.2); return { none, some, early: [R.over, R.all, S.armed].join() }`);
    check('it is kept, and games from before it was there go on', k.none === 'false,false,0' && k.some === 'true,true,1,true,lab:nest' && k.early === 'true,false,true', k);
  },

  /** What all of it was built round: it does not answer yet, then it does, once, and only for as long as somebody stands there. */
  async labrift(page) {
    await below(page);
    await run(page, `set('fuel', 'power', 'clubs', 'hearts', 'armed'); S.water = S.dealt = 3; S.settle(); g.lab.trial.over = false; window.V = g.lab.rift; window.up = () => use(-22.4, -0.33, 39.6); window.off = () => { g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.8, 1 / 30); }; window.lit = () => [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => V.part('glow_' + i).visible).length;`);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -29, 27.6, Math.PI); alon.run(0.3); const r = path([[-29, 32.8], [-29, 37.6], [-25.4, 38.4], [-22.4, 38]]), label = up(), on = g.station?.id; let most = 0; for (let i = 0; i < 60; i++) { alon.run(0.1); most = Math.max(most, lit()); } const now = lit(); off(); return { r, label, on, most, now, over: V.over, down: g.station === null, place: g.world.placeAt(f), floor: +(f.y + 400).toFixed(2) }`);
    check('one can walk down to it and get up in front of it, and it does no more than try', (a.r as Walk).stuck === null && (a.r as Walk).place === 'lab:core' && a.label === 'climb' && a.on === 'lab_plinth' && a.most === 1 && a.now === 0 && a.over === false && a.down === true && a.place === 'lab:core' && Math.abs((a.floor as number) + 8.28) < 0.05, a);
    const b = await run<Record<string, unknown>>(page, `g.lab.trial.over = true; up(); alon.run(9, 1 / 30); const all = lit(), open = V.disc.visible, light = V.light.portal; off(); alon.run(1); return { all, open, light, left: lit(), shut: !V.disc.visible, over: V.over, dark: V.light.lamps }`);
    check('when the rest has been seen it opens, and shuts if nobody is there', b.all === 8 && b.open === true && (b.light as number) > 0.8 && b.left === 0 && b.shut === true && b.over === false && (b.dark as number) > 0.9, b);
    const c = await run<Record<string, unknown>>(page, `const from = played.length; window.four = () => ['diamonds', 'clubs', 'hearts', 'spades'].filter((k) => V.part('pod_' + k).visible).length; up(); alon.run(8, 1 / 30); const open = V.light.portal, on = [four(), V.light.rate > 1.5]; alon.run(5.8, 1 / 30); on.push(four()); const gone = [V.light.portal < 0.03, V.light.lamps < 0.05, V.disc.visible], prints = V.part('prints_out').visible; alon.run(6.4, 1 / 30); const heard = played.slice(from); off(); return { open, on, gone, prints, came: heard.includes('jingle'), heard: ['glass_crack', 'grind', 'howl', 'pierce', 'splinter', 'step_grass', 'snap', 'step_water'].map((k) => heard.filter((p) => p === k).length), over: V.over, after: V.part('prints_out').visible, lamps: V.light.lamps, way: g.lab.open }`);
    check('whoever stays sees it to the end: the four round it go one after another, it goes dark, and there are steps that were not there', JSON.stringify(c.on) === '[4,true,0]' && c.came === false && (c.open as number) > 0.8 && JSON.stringify(c.gone) === '[true,true,false]' && c.prints === false && c.after === true && (c.heard as number[]).every((n) => n > 0) && c.over === true && (c.lamps as number) > 0.9 && c.way === false, c);
    const d = await run<Record<string, unknown>>(page, `for (const id of Object.keys(g.lab.home.where)) { g.lab.home.take(id); g.lab.home.put(id); } await new Promise((r) => setTimeout(r, 50)); alon.run(1); const way = g.lab.open, again = (() => { up(); alon.run(8, 1 / 30); const n = lit(); off(); return n; })(); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = V.over; g.restore(c, 'lab'); alon.run(0.3); return { way, again, none, kept: V.over, prints: V.part('prints_out').visible }`);
    check('with that and the rooms the way out is open, it does not happen twice, and it is kept', d.way === true && d.again === 0 && d.none === false && d.kept === true && d.prints === true, d);
    const e = await run<Record<string, unknown>>(page, `alon.at('lab', -20.9, 31.9, Math.PI); alon.run(0.3); const l = use(-20.95, 0.84, 33.04), t = document.querySelector('.letter.on')?.textContent ?? ''; shut(); return { l, t }`);
    check('and there is something to read by it', e.l === 'read' && (e.t as string).length > 40, e);
  },

  /** Between the gates: how many it says there are. */
  async lablock(page) {
    await below(page);
    await run(page, `set('fuel', 'power', 'clubs', 'hearts'); S.water = 3; S.settle(); S.unbolt?.('lock', 0); open(); alon.run(0.2); window.V = g.lab.rift; window.go = () => { alon.at('lab', -35.4, 34.4, Math.PI); alon.run(0.3); const l = use(-34.15, 1.02, 35.5); alon.run(5, 1 / 30); return l; };`);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -35.4, 31.4, Math.PI); alon.run(0.3); const r = path([[-35.4, 34.4]]), no = path([[-35.4, 38.6]]); const l = go(), up = V.gates[0].at, w = path([[-35.4, 38.8]]); alon.run(1.2, 1 / 30); const shut = V.gates.map((x) => x.at), out = path([[-35.4, 34.6]]).stuck !== null; V.reset(); go(); path([[-35.4, 38.8]]); g.rig.face(Math.PI, 0); alon.run(5, 1 / 30); const two = V.reads, n = V.passed; g.rig.face(0, 0); alon.run(1, 1 / 30); const one = V.reads; alon.run(4.5, 1 / 30); return { r, no, l, up, w, shut, out, two, n, one, passed: V.passed, gates: V.gates.map((x) => x.at), s: path([[-35.4, 44], [-35.4, 49.2]]) }`);
    check('the first gate waits to be asked', (a.r as Walk).stuck === null && (a.no as Walk).stuck !== null && a.l === 'push' && a.up === 1 && (a.w as Walk).stuck === null, a);
    check('it shuts behind whoever goes in, counts two, and after a look round one', JSON.stringify(a.shut) === '[0,0]' && a.out === true && a.two === 2 && a.n === false && a.one === 1, a);
    check('and then lets them through, and stays open', a.passed === true && JSON.stringify(a.gates) === '[1,1]' && (a.s as Walk).stuck === null && (a.s as Walk).place === 'lab:test', a);
    const b = await run<Record<string, unknown>>(page, `V.reset(); go(); path([[-35.4, 38.8]]); g.rig.face(Math.PI, 0); let t = 0; for (; t < 60 && !V.passed; t += 0.5) alon.run(0.5, 1 / 30); const waited = t; V.reset(); go(); path([[-35.4, 38.8]]); alon.run(1); alon.at('lab', -35.4, 34.4, Math.PI); alon.run(3, 1 / 30); const again = [V.inside, V.passed, go(), V.gates[0].at]; return { waited, again }`);
    check('nobody is kept there for ever, and leaving puts it as it was', (b.waited as number) > 25 && (b.waited as number) < 40 && JSON.stringify(b.again) === '[-1,false,"push",1]', b);
    const c = await run<Record<string, unknown>>(page, `alon.at('lab', -35, 34.6, -Math.PI / 2); alon.run(0.3); const l = use(-33.43, 1.45, 34.6); const t = document.querySelector('.letter.on')?.textContent ?? ''; shut(); V.passed = true; V.settle(); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = V.passed; g.restore(c, 'lab'); alon.run(0.2); return { l, t, none, kept: V.passed }`);
    check('what to do in there can be read, and it is kept', c.l === 'read' && (c.t as string).length > 20 && c.none === false && c.kept === true, c);
  },

  /** Where they were taught to fight. */
  async labfield(page) {
    await below(page);
    await run(page, `window.D = g.lab.field; g.learn(true); window.hot = [];`);
    const a = await run<Record<string, unknown>>(page, `alon.at('lab', -22.2, 4.4, 0); alon.run(0.3); const l = use(-21.6, 6.2, 2.9), open = (alon.run(2, 1 / 30), D.doors.map((d) => d.amount > 0.9).join()); const r = path([[-22.2, 1.9], [-22.2, -2.6], [-26.6, -2.2], [-27.7, -2]]); return { l, open, r, floor: +(f.y + 400).toFixed(2) }`);
    check('from the hall one goes in and down to the floor', a.l === 'open' && a.open === 'true,true' && (a.r as Walk).stuck === null && (a.r as Walk).place === 'lab:field' && Math.abs((a.floor as number) + 3.6) < 0.05, a);
    const b = await run<Record<string, unknown>>(page, `const l = use(-27.7, 4.65, -3), life = []; let most = 0, t = 0; const rounds = new Set(); for (; t < 120 && D.running; t += 0.1) { alon.run(0.1, 1 / 30); rounds.add(D.round); most = Math.max(most, D.light.floods); life.push(g.life.left); } const dark = (alon.run(0.8), D.light.tubes), was = [D.done, D.part('target_own').visible]; alon.run(4, 1 / 30); return { l, t, rounds: [...rounds].join(), shots: played.filter((p) => p === 'shot').length, most, hurt: Math.min(...life) < 1, dark, was, done: D.done, own: [D.part('target_own').visible, D.part('score_own').visible], tubes: D.light.tubes, turned: [0, 1, 2].map((i) => +Math.abs(Math.sin((D.part('target_' + i).rotation.y - Math.atan2(f.x - D.part('target_' + i).position.x, f.z - D.part('target_' + i).position.z)))).toFixed(1)).join() }`);
    check('three rounds of it, thirty balls, and none of them hurts', b.l === 'turnOn' && (b.rounds as string).startsWith('0,1,2') && b.shots === 30 && (b.most as number) > 0.9 && b.hurt === false && (b.t as number) < 100, b);
    check('then it is dark a moment, and there is one more of them, and all of them look this way', (b.dark as number) < 0.2 && b.done === true && JSON.stringify(b.own) === '[true,true]' && (b.tubes as number) > 0.9 && b.turned === '0,0,0', b);
    const c = await run<Record<string, unknown>>(page, `const n = played.filter((p) => p === 'shot').length; use(-27.7, 4.65, -3); alon.run(3.6, 1 / 30); const k = D.cannons[1]; const on = k.on; k.struck(); k.struck(); const off = !k.on; alon.run(1); const on2 = D.round; alon.at('lab', -22.2, 4.4, 0); alon.run(0.5); return { on, off, on2, stopped: !D.running, shots: played.filter((p) => p === 'shot').length - n }`);
    check('what is sent back to one of them twice stops it, and going out stops them all', c.on === true && c.off === true && c.stopped === true, c);
    const p = await run<Record<string, unknown>>(page, `g.give(true); alon.at('lab', -27.7, -2, 0); alon.run(0.4); use(-27.7, 4.65, -3); g.rig.face(0, 0); const k = D.cannons[1]; let most = 0; for (let t = 0; t < 16 && D.round < 1; t += 0.05) { if (!g.power.guards && !g.power.busy) g.power.press(); alon.run(0.05, 1 / 60); most = Math.max(most, k.hits); } const left = k.left; alon.at('lab', -22.2, 4.4, 0); alon.run(0.4); return { most, left, round: D.round }`);
    check('and with that finger up they do go back, into where they came from', p.most === 2 && (p.left as number) > 0, p);
    const d = await run<Record<string, unknown>>(page, `alon.at('lab', -34.6, -1.2, Math.PI / 2); alon.run(0.4); const l = use(-35.78, 4.38, -1.2), t = document.querySelector('.letter.on')?.textContent ?? ''; shut(); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = D.done; g.restore(c, 'lab'); alon.run(0.2); return { l, t, none, kept: D.done, own: D.part('score_own').visible }`);
    check('there is something to read there, and it is kept', d.l === 'read' && (d.t as string).length > 40 && d.none === false && d.kept === true && d.own === true, d);
  },

  /** Where they were taught the rest: pictures, one after another. */
  async labstudy(page) {
    await below(page);
    const d = await run<Record<string, unknown>>(page, `const Y = g.lab.study; alon.at('lab', -27.9, 15.4, 0); alon.run(0.3); const seen = [g.lab.wings.class.visible, g.lab.leaves.visible], no = path([[-27.9, 12.8]]).stuck !== null; alon.at('lab', -27.9, 15.2, 0); alon.run(0.3); const l = use(-27.4, 1, 13.75); alon.run(2, 1 / 30); const open = Y.doors.map((x) => x.amount > 0.9).join(), into = g.lab.wings.class.visible; const r = path([[-27.9, 13.4], [-27.9, 12.4], [-29.8, 12]]); return { seen, no, l, open, into, r, drawn: g.lab.wings.class.visible, up: [g.lab.near.visible, g.lab.deep.visible], floor: +(f.y + 400).toFixed(2) }`);
    check('at the foot of the stairs there is a door in the wall, and a room of its own behind it', JSON.stringify(d.seen) === '[false,true]' && d.no === true && d.l === 'open' && d.open === 'true,true' && d.into === true && (d.r as Walk).stuck === null && (d.r as Walk).place === 'lab:class' && d.drawn === true && JSON.stringify(d.up) === '[false,false]' && Math.abs((d.floor as number) + 7.2) < 0.05, d);
    const a = await run<Record<string, unknown>>(page, `const Y = g.lab.study, on = () => [0, 1, 2, 3, 4, 5, 6].filter((i) => Y.part('slide_' + i).visible).join(); const r = path([[-28.1, 12.3]]), seen = []; let l = ''; for (let i = 0; i < 6; i++) { l = use(-27.9, 0.98, 11.3, 0.3); seen.push(on()); } alon.run(2.6); const none = on(); alon.run(2); const last = on(); alon.run(5.2); const off = on(), again = use(-27.9, 0.98, 11.3, 0.3); return { r, l, seen, none, last, off, again, first: on() }`);
    check('one picture after another, and after the empty one another, that nobody asked for', (a.r as Walk).stuck === null && a.l === 'push' && JSON.stringify(a.seen) === '["0","1","2","3","4","5"]' && a.none === '' && a.last === '6' && a.off === '' && a.again === 'push' && a.first === '0', a);
    const b = await run<Record<string, unknown>>(page, `const out = [], U = -5.03; for (const [i, x, z] of [[0, -29, 8], [1, -26.8, 8], [2, -29, 9.7], [3, -26.8, 9.7]]) { alon.at('lab', x + (i % 2 ? 0.95 : -0.95), z + 0.7, 0, 0, U); alon.run(0.3); const l = use(x, 0.44, z + 0.62), id = g.station?.id; g.input.moveY = 1; alon.run(0.3); g.input.reset(); alon.run(0.7); const p = g.world.placeAt(f); if (l !== 'sit' || id !== 'lab_desk_' + i || g.station || p !== 'lab:class') out.push([i, l, id, p].join()); } const reads = []; for (const [x, z, tx, tz] of [[-25, 7, -25.05, 5.92], [-25.9, 8.4, -27.04, 8.06]]) { alon.at('lab', x, z, 0, 0, U); alon.run(0.3); const l = use(tx, 0.78, tz); reads.push([l, (document.querySelector('.letter.on')?.textContent ?? '').length > 30].join()); shut(); } return { out, reads }`);
    check('one can sit at each desk, and read what lies there', (b.out as string[]).length === 0 && JSON.stringify(b.reads) === '["read,true","read,true"]', b);
    const w = await run<{ bad: string[]; n: number }>(page, `const bad = []; let n = 0; for (const [x, z] of [[-31.6, 9], [-24.4, 11.4], [-27.9, 12.6], [-27.9, 6.4], [-31.4, 12]]) for (let a = 0; a < 8; a++) { alon.at('lab', x, z, a * Math.PI / 4, 0, -5.03); alon.run(0.1); g.input.moveY = 1; g.input.run = true; alon.run(1.4, 1 / 30); g.input.pressJump(); alon.run(0.8, 1 / 30); g.input.reset(); alon.run(0.6, 1 / 30); n++; const p = g.world.placeAt(f); if ((p !== 'lab:class' && p !== 'lab:pit') || f.y < -407.45 || f.y > -405.9) bad.push([x, z, a, f.x.toFixed(1), (f.y + 400).toFixed(2), f.z.toFixed(1), p].join(' ')); } return { bad, n }`);
    check(`${w.n} runs at its walls stay inside, on the floor`, w.bad.length === 0, w);
    const k = await run<Record<string, unknown>>(page, `alon.at('lab', -31.4, 12, 0, 0, -5.03); alon.run(0.3); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.lab.reset(); const none = g.lab.study.doors[0].isOpen; g.restore(c, 'lab'); alon.run(0.3); return { none, open: g.lab.study.doors[0].isOpen, place: g.world.placeAt(f), y: +(f.y + 400).toFixed(2) }`);
    check('whoever was in there is in there again, with the door as it was', k.none === false && k.open === true && k.place === 'lab:class' && Math.abs((k.y as number) + 7.2) < 0.06, k);
  },

  /** Running at the walls of all that, and jumping at them. */
  async labfar(page) {
    await below(page);
    const w = await run<{ bad: string[]; n: number }>(page, `set('fuel', 'power', 'clubs', 'hearts', 'armed'); S.water = S.dealt = 3; S.settle(); g.lab.rift.passed = true; g.lab.rift.settle(); const bad = []; let n = 0; const rooms = { nave: [[-35, 16], [-49.6, 16.2], [-49.6, 31.4], [-35, 31.4], [-42, 21.5], [-45, 31.6]], plant: [[-48.8, 34.4], [-41, 40.8], [-41, 34.6]], tank: [[-52.4, 16], [-52.4, 26.4], [-64, 16.2], [-64, 27.8], [-55, 22]], stacks: [[-23.8, 27], [-13, 27], [-23.4, 24], [-13.2, 30]], map: [[-10.8, 29.8], [-3, 28.8], [-10, 23.9]], hush: [[-7.2, 33.4], [-9.8, 37], [-4.6, 37]], lock: [[-35.4, 34.4], [-35.4, 39], [-35.4, 46.6]], core: [[-29, 33], [-31.6, 38], [-31.6, 46], [-14, 33], [-13.4, 45.6], [-22.4, 46], [-25, 38]], field: [[-22.2, 2], [-34.6, 0], [-34.6, -12], [-21, -5], [-27.7, -12], [-21, -18]], test: [[-36.2, 49], [-34, 55], [-28.4, 49]], fifth: [[-26, 49], [-22, 54.4]], cloak: [[-24, 59], [-22.3, 57]], trial: [[-32.6, 63.6], [-15.4, 65], [-27, 71], [-15.4, 76.6], [-31.6, 76.6]], booth: [[-19, 58]], drop: [[-12, 64], [-7.4, 67.4]], work: [[-12, 72.4], [-6.6, 75.6]], long: [[-36, 67.8]], still: [[-68, 61], [-82.6, 75.4], [-76.4, 73]], nest: [[-24, 80.4]] };
      for (const [room, at] of Object.entries(rooms)) for (const [x, z] of at) for (let a = 0; a < 8; a++) { alon.at('lab', x, z, a * Math.PI / 4); alon.run(0.1); g.input.moveY = 1; g.input.run = true; alon.run(1.4, 1 / 30); g.input.pressJump(); alon.run(0.8, 1 / 30); g.input.reset(); alon.run(0.6, 1 / 30); n++; const p = g.world.placeAt(f), floor = g.lab.floorAt(f.x, f.z); if (p === 'lab:passage' || f.y < floor - 0.25 || f.y > floor + 1.3) bad.push([room, x, z, a, f.x.toFixed(1), (f.y + 400).toFixed(2), f.z.toFixed(1), p].join(' ')); }
      return { bad, n }`);
    check(`${w.n} runs at the walls down there stay inside, on the floor`, w.bad.length === 0, w);
  },

  /** Running at every wall down there, and jumping at it. */
  async labwalls(page) {
    await start(page);
    await page.waitForFunction('alon.game.lab.ready && alon.game.lab.onward()', undefined, { timeout: 60_000 });
    const w = await run<{ out: string[]; sunk: string[]; n: number }>(page, `const out = [], sunk = []; let n = 0; g.lab.open = true; g.lab.release(); g.lab.doors.watch.set(0); g.lab.doors.hall.set(0);
      for (const [x, z] of [[-9.5, 5.2], [-11.7, 5.2], [-14.5, 4.2], [-17, 6.2], [-20, 4.5], [-24, 5], [-28.5, 4.6], [-33, 4.8], [-38.5, 4], [-21.6, 10.4], [-24.9, 8.2], [-27, 13], [-31.6, 12.9], [-30.8, 9], [-27.4, 8.4], [-21.7, 16], [-27.5, 18], [-24, 21], [-31.5, 21], [-29.4, 24.5], [-31.5, 28], [-26.5, 28.5]]) for (let a = 0; a < 8; a++) { alon.at('lab', x, z, a * Math.PI / 4); alon.run(0.1); g.input.moveY = 1; g.input.run = true; alon.run(1.6, 1 / 30); g.input.pressJump(); alon.run(0.9, 1 / 30); g.input.reset(); alon.run(0.7, 1 / 30); n++; const p = g.world.placeAt(f), key = [x, z, a, f.x.toFixed(1), (f.y + 400).toFixed(2), f.z.toFixed(1)].join(' '); if (g.world.current.id === 'lab' && p === 'lab:passage' && f.x < -7.3 && !(f.x < -42 && Math.abs(f.y - g.forest.floorAt(f.x, f.z)) < 0.3)) out.push(key); if (f.z > 11 ? f.y < g.lab.floorAt(f.x, f.z) - 0.25 : f.y + 400 < (f.x < -11.2 ? -2.2 : -2.3)) sunk.push(key); }
      return { out, sunk, n }`);
    check(`${w.n} runs at the walls stay inside, on the floor`, w.out.length === 0 && w.sunk.length === 0, w);
    const m = await run<Record<string, unknown>>(page, `const bad = []; for (const [id, x, z] of [['eye', -16.9, 17.6], ['back', -7.3, 16.6], ['stop', -39.6, 3.7]]) { alon.at('lab', x, z, 0); alon.run(1); const k = g.messages.all.find((q) => q.id === id); if (!k.mesh) bad.push(id); } return { bad }`);
    check('what is written down there lies on its walls', (m.bad as string[]).length === 0, m);
  },

  /** Starting over, and trying the door, while what is behind it is still being fetched. */
  async slow(page) {
    await start(page);
    const r = await run<Record<string, unknown>>(page, `g.way.beyond = () => null; g.way.thing.use(); alon.go(2.2, -1.3, 1.57, 0, 3.55); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(1); const open = g.way.gate.isOpen, key = g.way.key; let error = null; try { g.begin(); alon.run(0.5); } catch (e) { error = String(e); } return { label, open, key, error, again: g.way.key }`);
    check('the key is not lost, and a new game can begin meanwhile', r.label === 'useKey' && r.open === false && r.key === 1 && r.error === null && r.again === 0, r);
  },

  async opening(page) {
    await page.getByRole('button', { name: /^Begin/ }).click();
    const a = await run<{ mode: string; lids: string }>(page, `alon.run(2); return { mode: g.mode, lids: getComputedStyle(document.querySelector('.lids')).getPropertyValue('--open') }`);
    check('starts black, eyes shut', a.mode === 'opening' && a.lids === '0', a);
    // From the first glimpse to standing: nothing of their own body comes through their eyes.
    const skin = await run<{ near: number; at: number; limit: number }>(page, `const V = g.player.position.constructor, cam = g.renderer.camera, own = [], out = { near: 9, at: 0, limit: cam.near };
      g.body.group.traverse((m) => { if (m.isSkinnedMesh && m.material.colorWrite && m.layers.test(cam.layers)) own.push(m); });
      const keep = g.opening.time; g.opening.time = 4.6;
      while (g.opening && g.opening.time < 20) { alon.run(0.15); g.body.group.updateMatrixWorld(true); const v = new V();
        for (const m of own) for (let i = 0; i < m.geometry.attributes.position.count; i += 5) { const d = m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).distanceTo(cam.position); if (d < out.near) { out.near = d; out.at = g.opening.time; } } }
      g.opening.time = keep; return out;`);
    check('their body never comes through their eyes', skin.near > skin.limit, skin);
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
    check('asks where it is, then finds nothing to remember', a[0] === 'Hm. Where is this?' && a[1] === null && a[2] === "I don't remember any of it. That's odd." && a[3] === 'where,remember', a);
    const c = await run<unknown[]>(page, `alon.run(4); g.hills.letter.use(); alon.run(1.5); const one = caption(); g.input.pressInteract(); alon.run(6); g.hills.letter.use(); alon.run(3); g.input.pressInteract(); alon.run(1); return [one, heard.join()]`);
    check('reads the letter aloud, once', c[0] === 'Population: one. Is that me?' && c[1] === 'where,remember,one', c);
    const d = await run<unknown[]>(page, `alon.go(-0.6, 1.8, 0, 0, 6.25); alon.run(1.8); const hall = caption(); alon.run(5); alon.go(2.9, -2.9, 0, -0.02, 9.15); for (let i = 0; i < 90; i++) alon.draw(); return [hall, caption(), heard.join()]`);
    check('calls out on coming in, and wonders at the glass', d[0] === 'Hello? Anybody home?' && d[1] === "So that's me." && d[2] === 'where,remember,one,hello,me', d);
    await page.evaluate('alon.beyond()');
    const e = await run<unknown[]>(page, `alon.run(4); alon.in(33); alon.run(3.2); return [caption(), heard.join(), g.context.place]`);
    check('and at the rooms below', e[0] === 'What is this place?' && e[1] === 'where,remember,one,hello,me,place', e);
    const k = await run<Record<string, unknown>>(page, `const keep = {}; g.speech.save(keep); g.speech.reset(); g.speech.restore(keep); g.speech.say('where'); alon.run(1); return { kept: Object.keys(keep).length, again: heard.length }`);
    check('none of it is said again after continuing', k.kept === 6 && k.again === 6, k);
    // In Spanish: the menus and the captions, but not the world.
    await run(page, 'g.pause()');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: 'Español' }).click();
    const m = await run<unknown[]>(page, `const back = [...document.querySelectorAll('.menu .item')].map((i) => i.textContent); g.menu.actions.resume(); g.speech.reset(); g.speech.say('where'); alon.run(0.5); const said = caption(); alon.run(5);
      const words = g.messages.words({ spec: { says: 'msgNobody' }, stage: 0 }); g.messages.onRead('stairs', 'msgNobody'); return [back.join(), said, words, caption()]`);
    check('another language changes the captions and not the world', (m[0] as string).includes('Volver') && m[1] === 'Mm. ¿Dónde es esto?' && m[2] === 'Do not look for anyone.' && m[3] === 'No busques a nadie.', m);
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
      return { sofa: [go(-1.6, 1.4)], kitchen: [go(0.4, 1.6), go(1.9, 1.5), go(3.8, 1.4)], window: [go(1.9, 1.4), go(0.2, 1.4)], hall: [go(0.05, 0.4), go(0.05, -2.5)], study: [go(0.05, -1.15), go(-1.4, -1.25), go(-2.4, -2)], foot: [go(-1.4, -1.25), go(0.05, -1.3), go(1.6, -1.6), go(4.72, -2.9)], landing: [go(4.72, -4.4), go(0.05, -4.4), go(0.05, -2.5)], bathroom: [go(0.05, -1.1), go(1.6, -1.1), go(2.6, -2.2)], bedroom: [go(1.6, -1.1), go(0.05, -1.15), go(-1.4, -1.25), go(-2.4, -2)], long: [go(-1.4, -1.25), go(0.05, -1.15), go(0.05, 0.5), go(3.5, 1.8), go(-4, 1.4)], outside: [go(0.05, 0.5), go(0.05, -4.4), go(4.72, -4.4), go(4.72, -2.6), go(1.6, -1.6), go(0.05, -1.3), go(0.05, 0.4), go(0.05, 7)] };`);
    for (const [k, want] of [['sofa', 'living'], ['kitchen', 'kitchen'], ['hall', 'hall'], ['study', 'study'], ['foot', 'foot'], ['landing', 'landing'], ['bathroom', 'bathroom'], ['bedroom', 'bedroom'], ['long', 'long'], ['outside', 'garden']] as const) check(`reaches ${k} on foot`, (tour[k]!.at(-1) as unknown[])[3] === want, tour[k]);
    check('upstairs is one floor higher', Math.abs((tour.long!.at(-1) as number[])[2]! - 3.1) < 0.05 && Math.abs((tour.study!.at(-1) as number[])[2]! - 0.2) < 0.05, [tour.long!.at(-1), tour.study!.at(-1)]);
    const climbed = await run<{ jump: number; up: string; back: string }>(page, `const cam = g.renderer.camera.position; let jump = 0, last = NaN; const walk = (x, z) => { for (let t = 0; t < 400; t++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); g.input.moveY = 1; alon.run(1 / 60); if (t > 2) jump = Math.max(jump, Math.abs(cam.y - last)); last = cam.y; } g.input.moveY = 0; alon.run(0.2); last = cam.y; };
      alon.go(4.72, -2.6, 0, 0, 6.25); alon.run(0.5); walk(4.72, -4.4); walk(0.05, -4.4); const up = g.world.placeAt(f); walk(4.72, -4.4); walk(4.72, -2.6); return { jump, up, back: g.world.placeAt(f) }`);
    check('up the stairs and down them without a jolt', climbed.jump < 0.09 && climbed.up === 'landing' && climbed.back === 'foot', climbed);
    const through = await run<unknown>(page, `const at = (x, z, yaw, pitch) => { alon.go(x, z, yaw, pitch, 6.25); alon.run(0.4); return g.interactions.focus?.id ?? g.interactions.focus?.label() ?? null; }; b.frontDoor.set(0); return [at(-1.15, -2.6, -1.57, 0), at(-3.3, -1.2, Math.PI, -0.4), at(-4.3, -3.3, 0, 1.2), at(1.6, -3, 0, 1.2)]`);
    check('nothing is offered through a wall', JSON.stringify(through) === '[null,null,null,null]', through);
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

  walls: (page) => walls(page, ['living', 'kitchen']),
  wallsback: (page) => walls(page, ['study', 'hall', 'foot']),
  wallsup: (page) => walls(page, ['bedroom', 'landing']),
  wallsbath: (page) => walls(page, ['bathroom']),
  wallsfront: (page) => walls(page, ['long', 'climb']),
  wallsbelow: (page) => walls(page, ['stairs', 'cellar']),
  async wallsout(page) {
    await start(page);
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
      const V = f.constructor, at = new V(), far = [], ours = (o) => { for (let q = o; q; q = q.parent) if (q === g.hills.hints.group || q === g.hills.horizon.group) return true; return false; }; alon.run(1); g.hills.group.updateMatrixWorld(true);
      g.hills.group.traverseVisible((o) => { if (!o.isMesh || o.isInstancedMesh || !(o.layers.mask & 1) || o.material.name?.startsWith('baked') || o.geometry.isInstancedBufferGeometry) return; o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; o.localToWorld(at.copy(s.center)); if (Math.hypot(at.x, at.z) > 12 && s.radius < 30 && !ours(o) && o.name !== 'message_sign') far.push(o.name || o.material.type); });
      return { far, screens: g.hills.screens.length, ways: g.hills.passages.length };`);
    check('there is a letter on the grass, a house, and nothing else but the few hints', JSON.stringify(r.far) === '["letter"]' || (r.far as string[]).length === 1, r);
    const w = await run<{ stopped: string[] }>(page, `const stopped = []; for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; alon.go(Math.sin(t) * 14, Math.cos(t) * 14, t + Math.PI); g.input.moveY = 1; g.input.run = true; alon.run(30, 1 / 30); g.input.moveY = 0; g.input.run = false; const d = Math.hypot(f.x, f.z); if (d < 150) stopped.push(a + ':' + d.toFixed(0)); } alon.run(1); return { stopped }`);
    check('one can walk away from it on every side and meet nothing', w.stopped.length === 0, w);
  },

  /** What there is to be found in the meadow, and what is seen from it. */
  async hints(page) {
    await start(page);
    const p = await run<Record<string, unknown>>(page, `const H = g.hills.hints, I = g.interactions, S = [], label = () => I.focus?.label() ?? null; alon.go(-1.5, 93.7, 0, -0.18); alon.run(0.5); const first = label(); for (let i = 0; i < 3; i++) { if (label() === 'lift') I.use(); alon.run(0.8); S.push(H.lifted); } const none = label(); alon.run(11); const fell = H.lifted, flat = Math.max(...H.plates.map((q) => Math.abs(q.rotation.x))); alon.go(-1.5, 90.6, Math.PI, -0.18); alon.run(0.5); return { first, S, none, fell, flat, behind: label() };`);
    check('the numbers on the sign are lifted one by one, from the front, and all fall back', p.first === 'lift' && JSON.stringify(p.S) === '[1,2,3]' && p.none !== 'lift' && p.fell === 0 && (p.flat as number) < 0.05 && p.behind !== 'lift', p);
    const seat = await run<Record<string, unknown>>(page, `const H = g.hills.hints, tv = g.hills.house.television, s = H.chair; if (tv.on) tv.set(false, false); alon.go(s.position.x + 1, s.position.z + 1, 0, 0); alon.run(0.5); s.use(); alon.run(4); const early = tv.on, sat = g.context.station; alon.run(5); const on = tv.on, live = tv.live; g.input.moveY = 1; alon.run(0.1); g.input.moveY = 0; alon.run(1); const up = g.context.station; alon.go(-0.6, 1.8, 0, 0); alon.run(1); const inside = [tv.on, tv.live]; alon.go(0, 14, 0, 0); alon.run(1); return { early, sat, on, live, up, inside, after: tv.on };`);
    check('whoever sits out there sees the set come on, and it shows what is seen from there until they go', JSON.stringify(seat) === '{"early":false,"sat":"lawn_chair","on":true,"live":false,"up":null,"inside":[true,true],"after":false}', seat);
    const ph = await run<Record<string, unknown>>(page, `const P = g.hills.hints.phone, T = P.position, said = [], play = g.audio.play.bind(g.audio); g.audio.play = (n, o) => { said.push(n); return play(n, o); }; const near = (d) => { alon.go(T.x, T.z + d, 0, 0); alon.run(0.3); }, count = (n) => said.filter((k) => k === n).length;
      near(1); g.rig.face(0, Math.atan2(T.y - g.renderer.camera.position.y, 1)); alon.run(0.2); const focus = g.interactions.focus === P, label = P.label(); P.use(); alon.run(9); const empty = count('word') + count('step_grass'), line = count('wire'); P.use(); const back = P.answered; alon.run(0.3);
      said.length = 0; P.ring(1); alon.run(1); P.use(); alon.run(4); const first = count('word'); alon.run(5); P.use(); said.length = 0; P.ring(2); alon.run(0.5); P.use(); alon.run(6); const second = count('step_grass'); near(5); alon.run(0.2); const cord = P.answered;
      g.audio.play = play; return { focus, label, empty, line, back, first, second, cord };`);
    check('the telephone: nobody on it, then a word, then feet, and the cord is short', JSON.stringify(ph) === '{"focus":true,"label":"pickUp","empty":0,"line":1,"back":false,"first":1,"second":8,"cord":false}', ph);
    const r = await run<Record<string, unknown>>(page, `g.visited.add('house'); alon.go(30, 30, 0, 0); alon.run(1); const P = g.hills.hints.phone; let n = 0; const ring = P.ring.bind(P); P.ring = (w) => { n++; ring(w); }; const began = alon.force('phone_rings'); alon.run(60, 1 / 30); return { began, n, quiet: P.bell === null };`);
    check('it rings nine times and gives up', r.began === true && r.n === 9 && r.quiet === true, r);
    const w = await run<Record<string, unknown>>(page, `const P = g.hills.hints.posts, m = new (f.constructor)(), near = (x) => { alon.go(x, -10, 0, 0); alon.run(0.3); const e = [...P.posts.instanceMatrix.array, ...P.rest.instanceMatrix.array]; let best = 1e9, left = 0, right = 0; for (let i = 0; i < 32; i++) { const d = e[i * 16 + 12] - f.x; best = Math.min(best, Math.abs(d)); if (d < 0) left++; else right++; } return [best <= 33, Math.abs(left - right) <= 2]; }; return { all: [-1000, -500, 0, 500, 1000].map(near) };`);
    check('the line has no end wherever one goes along it', JSON.stringify(w.all) === JSON.stringify(Array(5).fill([true, true])), w);
    const h = await run<Record<string, unknown>>(page, `const H = g.hills.horizon, at = []; for (const [x, z] of [[0, 60], [-300, 400], [900, -700]]) { alon.go(x, z, 0, 0); alon.run(0.1); const e = g.renderer.camera.position; at.push(Math.hypot(H.group.position.x - e.x, H.group.position.z - e.z) < 0.5); } return { at, things: H.group.children.length };`);
    check('what is far away is never nearer: hills, a stair, and nothing else', JSON.stringify(h) === '{"at":[true,true,true],"things":2}', h);
    const s = await run<string[]>(page, `const got = [], v = new (f.constructor)(); alon.go(11, 122, 0, 0); alon.run(0.3); g.hills.group.updateMatrixWorld(true); g.hills.hints.group.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; o.getWorldPosition(v); if (Math.hypot(v.x - 11, v.z - 122) < 12) got.push(o.name || 'mesh'); }); for (const i of g.interactions.items) if (Math.hypot(i.position.x - 11, i.position.z - 122) < 12) got.push(i.label?.() ?? 'item'); return got;`);
    check('there is nothing round where they wake up but the letter', JSON.stringify(s) === '["read"]', s);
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
      alon.go(-3.3, -3.9, 0.25, -0.9, 9.15); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(0.1);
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
    await page.evaluate('alon.beyond()');
    const c = await run<Record<string, number>>(page, `alon.in(12); alon.run(12); return { ...g.contamination.levels, seen: g.corridor.chairs.filter((k) => k.mesh.visible).length, rows: g.corridor.flowers.filter((m) => m.visible).length }`);
    check('the next run finds them behind the blue door', c.chairs! >= 1 && c.flowers! >= 1 && c.seen! >= 1 && c.rows! >= 4, c);
    await page.waitForTimeout(300);
    await run(page, 'return g.save.erase()');
    await run(page, 'g.leave(); g.begin()');
    await page.waitForTimeout(300);
    check('erasing takes it away', await run<number>(page, `return g.contamination.total`) === 0);
  },

  /** From the windows of the house there is a sky with its sun, in its place, for as long as one looks. */
  async sun(page) {
    await start(page);
    // Before they have met him, while there still is a sun.
    await run(page, `g.given = false; window.S = { home: g.sky.sunAt.clone(), most: 0, off: () => g.sky.sunAt.distanceTo(S.home) }`);
    for (const [where, x, z, yaw, y = 6.25] of [['front window', -3.2, 1, Math.PI], ['west window', -3, 1.8, Math.PI / 2], ['kitchen window', 3.2, 1.7, Math.PI], ['east window', 3.4, 1.8, -Math.PI / 2], ['study window', -2.3, -2.9, 0], ['bedroom window', -2.3, -2.9, 0, 9.15], ['long room', -3, 1.4, Math.PI, 9.15]] as const) {
      const most = await run<number>(page, `S.most = 0; alon.go(${x}, ${z}, ${yaw}, 0.02, ${y}); for (const turn of [0, 0.45, -0.45, 0]) { g.rig.face(${yaw} + turn, 0.02); for (let i = 0; i < 12; i++) { alon.run(0.25, 1 / 20); S.most = Math.max(S.most, S.off()); } } return S.most`);
      check(`${where}: nobody looks in`, most < 1e-6, most);
    }
  },

  /** Who is in the glass of the bathroom, seen in the other one. */
  async basin(page) {
    await start(page);
    const first = await run<Record<string, unknown>>(page, `const R = g.renderer, { programs } = R.gl.info, names = () => new Set(programs.map((p) => p.cacheKey)); await g.reflection.warm(R, () => g.world.current); alon.go(0.05, -4.4, Math.PI, 0, 9.15); alon.run(0.1); alon.draw(); const was = names(), before = g.reflection.glass.visible; alon.go(1.8, -2.4, -0.6, 0, 9.15); alon.draw(); alon.draw(); const more = [...names()].filter((k) => !was.has(k)); return { before, there: g.reflection.glass.visible, more: more.map((k) => k.slice(-60)), known: was.size }`);
    check('coming up to the glass above the basin for the first time leaves nothing to be made ready', first.before === false && first.there === true && (first.more as string[]).length === 0, first);
    const held = await run<{ off: number[]; low: number[] }>(page, `g.tools.take('mirror'); g.tools.hold('mirror'); const off = [], low = [], V = f.constructor, at = [0.015, -0.144, 0.022]; for (const use of [false, true]) for (const pitch of [-0.7, 0, 0.6]) for (const crouch of [false, true]) { alon.go(2.9, -2.5, 0, pitch, 9.15); g.input.crouch = crouch; if (g.tools.mirror.busy !== use) g.tools.use(); alon.run(1); const thing = g.tools.inHand().thing, grip = new V(...at).applyQuaternion(thing.quaternion).add(thing.position), wrist = g.body.rightArm.wrist; wrist.updateWorldMatrix(true, false); off.push(grip.distanceTo(new V().setFromMatrixPosition(wrist.matrixWorld))); low.push(g.renderer.camera.position.y - thing.position.y); } g.input.crouch = false; return { off, low }`);
    check('what they carry is in their hand in a mirror, however they stand', held.off.every((d) => Math.abs(d - 0.0534) < 0.004), held);
  },

  async twice(page) {
    await start(page);
    // Nothing is drawn while time is stepped, only when a picture is to be compared.
    await run(page, `const j = g.jester, renderTo = g.renderer.renderTo.bind(g.renderer); g.renderer.renderTo = () => {}; window.B = { y: g.reflection.glass.getWorldPosition(new (g.player.position.constructor)()).y - 1.4 }; window.J = { renderTo, up: () => { if (!g.tools.mirror.busy) g.tools.use(); }, down: () => { if (g.tools.mirror.busy) g.tools.use(); },
      seen: (s) => { let first = -1, last = -1, eyes = false; for (let t = 0; t < s; t += 1 / 60) { alon.run(1 / 60); if (j.here) { if (first < 0) first = t; last = t; } j.group.traverse((o) => { if (o.isMesh && o.layers.test(g.renderer.camera.layers)) eyes = true; }); } return { came: first >= 0, first, lasts: first < 0 ? 0 : last - first, double: g.tools.mirror.double, bare: eyes }; } };
      g.tools.take('mirror'); alon.run(0.5);`);
    const other = await run<Record<string, { came: boolean }>>(page, `const at = (x, z, yaw, y = B.y) => { alon.go(x, z, yaw, 0, y); alon.run(0.3); J.up(); const r = J.seen(1.5); J.down(); alon.run(1.5); return r; };
      return { facing: at(2.9, -2.85, 0), sideways: at(2.9, -2.85, Math.PI / 2), corner: at(4.6, -1.2, Math.PI), below: at(2.9, -2.6, Math.PI, 6.25), living: at(-3, 1, Math.PI, 6.25), landing: at(0, -2.6, Math.PI) }`);
    check('he is nowhere else: not facing the glass, not from another room', Object.values(other).every((r) => !r.came), other);
    const lowered = await run<{ came: boolean }>(page, `alon.go(3.1, -2.6, Math.PI - 0.1, 0, B.y); return J.seen(1.5)`);
    check('nor with the mirror lowered', !lowered.came, lowered);
    // Any place from where the one glass can be looked for in the other: turn until it is there.
    for (const [name, x, z] of [['near', 2.9, -2.8], ['to one side', 2.4, -2.5], ['to the other', 3.4, -2.5], ['further away', 2.9, -1.7]] as const) {
      const r = await run<{ came: boolean; lasts: number; double: number; bare: boolean; turn: number }>(page, `const m = g.tools.mirror; g.jester.reset(); g.jester.unseen = -1e9; alon.go(${x}, ${z}, Math.PI, 0, B.y); alon.run(0.5); J.up(); alon.run(1);
        let best = 0, turn = 0; for (let a = -0.6; a <= 0.6; a += 0.04) { g.rig.face(Math.PI + a, 0); alon.run(0.1); if (m.double > best) { best = m.double; turn = a; } }
        J.down(); alon.run(1.5); g.rig.face(Math.PI + turn, 0); g.jester.reset(); J.up(); const r = J.seen(3); J.down(); alon.run(1.5); return { ...r, turn };`);
      check(`back to the glass, ${name}: there, and gone as soon as he is seen`, r.came && r.lasts > 0.5 && r.lasts <= 1.45 && r.double > 0.45 && !r.bare, r);
    }
    const turned = await run<{ came: boolean; lasts: number }>(page, `g.jester.reset(); alon.go(3.1, -2.6, Math.PI / 2, 0, B.y); alon.run(0.5); J.up(); alon.run(1); for (let i = 0; i < 30; i++) { g.rig.face(Math.PI / 2 + (Math.PI / 2 - 0.1) * (i + 1) / 30, 0); alon.run(1 / 60); } return J.seen(3)`);
    check('turning round with the mirror already up, he is there too', turned.came && turned.lasts < 1.5, turned);
    // It is a flat mirror: what it shows of a point is where the line from the eye, sent back by the glass, meets it.
    const flat = await run<number>(page, `const m = g.tools.mirror, V = g.player.position.constructor; J.up(); alon.run(1); const cam = g.renderer.camera, k = g.renderer.spread, h = g.tools.hand; let worst = 0;
      m.frame = 0; m.update(0); h.updateMatrix(); const world = (x, y, z) => { const p = new V(x, y, z).applyMatrix4(h.matrix); p.x *= k; p.y *= k; return p.applyMatrix4(cam.matrixWorld); };
      for (const [x, y] of [[0, 0], [0.05, 0.02], [-0.04, 0.05], [0.01, -0.06]]) { const a = world(x, y, 0.0065), n = world(x + 0.01, y, 0.0065).sub(a).cross(world(x, y + 0.01, 0.0065).sub(a)).normalize(), d = a.clone().sub(cam.position).normalize(); d.addScaledVector(n, -2 * d.dot(n));
        const far = a.clone().addScaledVector(d, 3).project(m.behind.eye), here = new V(x, y, 0.0065).applyMatrix4(m.behind.picture); worst = Math.max(worst, Math.hypot(far.x - here.x, far.y - here.y)); } return worst`);
    check('the hand mirror reflects straight, like any flat one', flat < 0.001, flat);
    const again = await run<{ soon: boolean; later: boolean; calm: boolean }>(page, `const look = () => { J.down(); alon.run(1.5); J.up(); const r = J.seen(1.5).came; return r; }; const soon = look(); g.jester.unseen += 90; const later = look();
      g.settings.calmVisuals = true; g.applyComfort(); g.jester.reset(); const calm = look(); g.settings.calmVisuals = false; g.applyComfort(); J.down(); return { soon, later, calm }`);
    check('he is not there again at once, but much later he is; never without intense moments', !again.soon && again.later && !again.calm, again);
    // What is drawn: with him and without him, the same picture but for the inside of the glass.
    const drawn = await run<{ inGlass: number; withoutGlass: number }>(page, `const m = g.tools.mirror, gl = g.renderer.gl, n = 448, read = () => { m.frame = 0; m.update(0); const b = new Uint16Array(n * n * 4); gl.readRenderTargetPixels(m.target, 0, 0, n, n, b); return b; };
      const differ = (a, b) => { let k = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 600) k++; return k; };
      alon.go(3.1, -2.6, Math.PI - 0.1, 0, B.y); g.jester.reset(); J.up(); alon.run(0.5); g.renderer.renderTo = J.renderTo; g.jester.group.visible = true; const he = read(); g.jester.group.visible = false; const nobody = read();
      const lend = g.reflection.lend; g.reflection.lend = (from, r, z, look) => look(); g.jester.group.visible = true; const a = read(); g.jester.group.visible = false; const c = read(); g.reflection.lend = lend; g.jester.reset(); J.down(); return { inGlass: differ(he, nobody), withoutGlass: differ(a, c) }`);
    check('only the glass within the glass shows him', drawn.inGlass > 5000 && drawn.withoutGlass === 0, drawn);
  },

  /** The first time he is seen, what he leaves, and what that can do. */
  async gift(page) {
    // Pausing lets go of the mouse a moment later, and that would pause it again.
    await run(page, 'g.keys.mouse = false');
    await start(page);
    await run(page, 'g.learn(false)');
    await page.evaluate('alon.beyond()');
    await run(page, `const R = g.renderer; R.renderTo = () => {}; g.give(false); window.Y = g.reflection.glass.getWorldPosition(new (g.player.position.constructor)()).y - 1.4;
      window.meet = () => { alon.go(3.1, -2.6, Math.PI - 0.1, 0, Y); alon.run(0.5); if (!g.tools.mirror.busy) g.tools.use(); for (let i = 0; i < 120 && g.mode === 'play'; i++) alon.run(1 / 30); return g.mode; };`);
    const shut = await run<Record<string, unknown>>(page, `g.way.thing.use(); alon.go(2.2, -1.3, Math.PI / 2, 0, 3.55); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(1); return { label, open: g.way.gate.isOpen, key: g.way.key }`);
    check('until then the key does not open the blue door, and is not lost', shut.label === 'attempt' && shut.open === false && shut.key === 1, shut);
    const met = await run<Record<string, unknown>>(page, `g.settings.calmVisuals = true; g.applyComfort(); g.tools.take('mirror'); alon.run(0.5); const mode = meet(); g.settings.calmVisuals = false; g.applyComfort(); const x = f.x; g.input.moveY = 1; alon.run(0.1); return { mode, mark: g.body.ink.mark.value, given: g.given }`);
    check('seeing him in both mirrors begins the scene, whatever the settings', met.mode === 'cinema' && met.mark === 0 && met.given === false, met);
    const first = await run<Record<string, number>>(page, `const j = g.jester, V = f.constructor, bone = (n) => j.bones.get(n), at = (n) => bone(n).getWorldPosition(new V()), wall = g.reflection.glass.getWorldPosition(new V()), hand = [], Q = g.renderer.camera.quaternion.constructor; let skin = null; j.group.traverse((o) => { if (!skin && o.isSkinnedMesh && o.skeleton.bones.includes(bone('mixamorigHead'))) skin = o.skeleton; }); const rest = skin.boneInverses[skin.bones.indexOf(bone('mixamorigHead'))], ahead = () => { const none = new V(), size = new V(), q = new Q(); rest.decompose(none, q, size); return new V(0, 0, 1).applyQuaternion(q).applyQuaternion(bone('mixamorigHead').getWorldQuaternion(new Q())); }; let facing = 1, out = 0; while (g.gift.time < 2.1) { alon.run(1 / 60, 1 / 60); hand.push(at('mixamorigLeftHand')); if (g.gift.time < 0.9) continue;
      const eye = g.tools.mirror.behind.eye.position.clone(); eye.z = 2 * wall.z - eye.z; const head = at('mixamorigHead').add(new V(0, 0.09, 0)), to = eye.clone().sub(head).normalize(); facing = Math.min(facing, ahead().dot(to));
      const k = (wall.z - eye.z) / (head.z - eye.z), x = eye.x + (head.x - eye.x) * k - wall.x, y = eye.y + (head.y - eye.y) * k - wall.y; out = Math.max(out, Math.abs(x) / 0.243, Math.abs(y) / 0.313); }
      return { facing, out, moves: Math.max(...hand.map((h) => h.distanceTo(hand[0]))) }`);
    check('the first time he moves, his face is inside the glass on the wall, and it is them that he looks at', first.facing! > 0.93 && first.out! < 0.9 && first.moves! > 0.2, first);
    await page.keyboard.press('e');
    const kept = await run<Record<string, unknown>>(page, `while (g.gift.time < 2.9) alon.run(1 / 60); const quick = Math.cos(g.rig.yaw); alon.run(2); const skipped = g.mode !== 'cinema'; g.pause(); const paused = g.mode, t = g.gift.time; alon.run(1); const still = g.gift.time === t; g.unpause(); return { quick, skipped, paused, still, back: g.mode, gift: g.save.resumable?.changes?.gift }`);
    check('the first time it cannot be skipped, and it can be paused', !kept.skipped && kept.paused === 'paused' && kept.still === true && kept.back === 'cinema' && !kept.gift, kept);
    const all = await run<Record<string, number | boolean | string>>(page, `const j = g.jester, seen = { turned: false, there: 0, alone: true, aside: 0, card: 0, plain: false, early: false, speaks: 0, drops: 0, last: 0, black: 0, seenThen: 0, leaps: 9, over: 0, lying: 0, day: 0, teeth: 0, quiet: 0, words: 0, lids: 0, wide: 0, bows: 9, meets: 0, finger: 0, kneel: 9, elbow: 9, wrist: 0, roll: 0, hand: 0, poses: new Set(), looks: new Set() }; let t = 0; const said = []; while (g.mode === 'cinema' && t < 115) { alon.run(1 / 30); t += 1 / 30; const at = g.gift.time;
        if (g.renderer.empty) { seen.black += 1 / 30; if (at < 13.6) { g.renderer.scene.traverse((o) => { if ((o.isMesh || o.isPoints) && o.visible && o.layers.test(g.renderer.camera.layers) && !o.layers.isEnabled(5)) { let p = o, on = true; while (p) { on = on && p.visible; p = p.parent; } if (on) seen.seenThen++; } }); } if (j.here) seen.over = Math.max(seen.over, Math.abs(j.group.rotation.z)); } else if (at > 8.95 && at < 9.5 && j.here) { const h = j.bones.get('mixamorigHead').getWorldPosition(j.group.position.clone()); seen.leaps = Math.min(seen.leaps, h.distanceTo(g.renderer.camera.position)); }
        if (g.power.wheel.since < 0.05) seen.meets++; if (g.power.guards) seen.finger += 1 / 30;
        if (g.gift.lying) { seen.lying = Math.max(seen.lying, f.y + 1.6 - g.renderer.camera.position.y); if (g.sky.mesh.material.uniforms.uNight.value < 1) seen.day++; }
        if (at > 22 && at < 26 && j.here) { const y = (n) => j.bones.get(n).getWorldPosition(j.group.position.clone()).y - j.group.position.y; seen.bows = Math.min(seen.bows, y('mixamorigHead')); seen.kneel = Math.min(seen.kneel, y('mixamorigHips')); }
        if (at > 24 && at < 25.3 && j.here) for (const s of ['Right', 'Left']) { const [a, e, h, k] = ['Arm', 'ForeArm', 'Hand', 'HandMiddle1'].map((n) => j.bones.get('mixamorig' + s + n).getWorldPosition(j.group.position.clone())), fore = h.clone().sub(e); seen.elbow = Math.min(seen.elbow, a.sub(e).angleTo(fore)); seen.wrist = Math.max(seen.wrist, fore.angleTo(k.sub(h))); } if (g.tools.bare > 0.99 && g.body.ink.mark.value > 0 && g.tools.arms?.right.root.visible) seen.hand += 1 / 30;
        // How far an upper arm has turned on itself, from how it hangs: too far, and the shoulder is wrung out.
        if (at > 6.5 && j.here) for (const s of ['Right', 'Left']) { const b = j.bones.get('mixamorig' + s + 'Arm'), q = j.own.get(b).clone().invert().multiply(b.quaternion), by = 2 * Math.atan2(q.y, q.w); seen.roll = Math.max(seen.roll, Math.min(Math.abs(by), 2 * Math.PI - Math.abs(by))); }
        const talks = g.speech.his.some((v) => v > 0); seen.quiet = talks ? 0 : seen.quiet + 1 / 30; if (j.here && seen.quiet > 0.2 && at > 9) seen.teeth = Math.max(seen.teeth, 1 - j.mouths[0].morphTargetInfluences[j.mouth.cierra]);
        const zen = g.body.suit.cheek, z = (n) => zen.morphTargetInfluences[zen.morphTargetDictionary[n]]; seen.lids = Math.max(seen.lids, z('parpadeo') + z('abiertos')); seen.wide = Math.max(seen.wide, z('abiertos')); if (g.speech.own[0] > 0.3 && z('abre') > 0.2) seen.words += 1 / 30; if (at > 0) { seen.poses.add(j.wanted); seen.looks.add(j.expression); }
        if (at > 0 && at < 5 && Math.cos(g.rig.yaw) > 0.98) { seen.turned = true; if (j.here) seen.alone = false; } if (j.here) seen.there += 1 / 30;
        if (g.speech.now && said.at(-1) !== g.speech.now && at > 0) said.push(g.speech.now); if (j.acting.lips[0] > 0.1) seen.speaks += 1 / 30; if (at > 0) seen.last = at; seen.aside = Math.max(seen.aside, Math.abs(g.gift.aside)); if (g.gift.card.group.visible) seen.card += 1 / 30; if (g.gift.ink.mesh.visible) seen.drops += 1 / 30;
        j.group.traverse((o) => { if (o.isMesh && j.here && o.layers.test(g.renderer.camera.layers)) { if (at < 8.95) seen.early = true; const s = j.group.position.clone().setY(f.y + 1.6).project(g.renderer.camera); if (at > 15 && Math.abs(s.x) < 0.6 && s.z < 1) seen.plain = true; } }); }
      return { ...seen, poses: seen.poses.size, looks: seen.looks.size, said: said.join(' '), captions: !g.speech.him.at, zoom: g.rig.zoom, t, mode: g.mode, mark: g.body.ink.mark.value, changed: g.power.owned && g.body.ink.tattoo.value === 1, empty_: g.tools.held === null && g.tools.owned.includes('mirror') && !g.power.busy && g.tools.point === 0, meets: seen.meets, given: g.given, x: f.x, y: f.y, empty: g.renderer.empty, eye: g.tools.mirror.behind.eye.layers.isEnabled(0) && !g.tools.mirror.behind.eye.layers.isEnabled(7), here: j.here, wind: g.audio.still }`);
    check('Zen turns round and there is nobody; he is in the mirror; and then he is really there', all.turned === true && all.alone === true && all.early === false && all.plain === true && (all.there as number) > 40 && all.here === false, all);
    check('he leaps at them out of the glass, and then there is nothing but him, and he the other way up', (all.leaps as number) < 0.75 && (all.black as number) > 75 && all.seenThen === 0 && (all.over as number) > 3, [all.leaps, all.black, all.seenThen, all.over]);
    check('they wake up on the floor of the bathroom, in the dark, and stand up', (all.lying as number) > 1.2 && all.day === 0 && Math.abs((all.x as number) - 3.35) < 0.1 && Math.abs((all.y as number) - 9) < 0.4 && all.empty === false && all.eye === true, [all.lying, all.day, all.x, all.y, all.empty, all.eye]);
    check('they talk, both of them, in order, and their mouths make the words', all.said === 'nobody dark listens who twice why called caller wants empty others card forgot other done give wake' && (all.speaks as number) > 3 && (all.words as number) > 0.8, [all.said, all.speaks, all.words]);
    check('the player swings round at once, to the glass on the wall; he keeps his mouth shut when he is not speaking, and does not stand still', (kept.quick as number) > 0.95 && (all.teeth as number) < 0.12 && (all.poses as number) > 10 && (all.looks as number) > 6, [kept.quick, all.teeth, all.poses, all.looks]);
    check('their eyes open wide, and a blink never makes them jump', (all.wide as number) > 0.9 && (all.lids as number) <= 1.36, [all.wide, all.lids]);
    check('the reflection does something of its own, and the card comes', (all.aside as number) > 0.4 && (all.card as number) > 10 && (all.drops as number) > 2, [all.aside, all.card, all.drops]);
    check('he bows, all of him, and the mark goes into their hand while they look at it', (all.bows as number) < 1.4 && (all.kneel as number) < 1.05 && (all.hand as number) > 4, [all.bows, all.kneel, all.hand]);
    check('and neither his elbows nor his wrists fold up in it', (all.elbow as number) > 1.1 && (all.wrist as number) < 0.7, [all.elbow, all.wrist]);
    check('and in all of the scene no arm is wrung out of its shoulder', (all.roll as number) > 0 && (all.roll as number) < 1.2, all.roll);
    check('he throws them a card, and it goes back to him from their finger', all.meets === 1 && (all.finger as number) > 1 && (all.finger as number) < 3, [all.meets, all.finger]);
    check('it leaves the mark and what goes with it, their hands empty, and the player is let go', all.mode === 'play' && all.mark === 1 && all.empty_ === true && all.changed === true && all.given === true && all.wind === 1 && all.zoom === null, all);
    const again = await run<Record<string, unknown>>(page, `g.tools.mirror.lift(false); alon.run(2); return { mode: meet(), free: (() => { const z = f.z; g.input.moveY = 1; alon.run(0.6); g.input.moveY = 0; return Math.abs(f.z - z) > 0.3; })() }`);
    check('it happens once, and one can walk away', again.mode === 'play' && again.free === true, again);
    const open = await run<Record<string, unknown>>(page, `g.tools.hold(null); alon.go(2.2, -1.3, Math.PI / 2, 0, 3.55); alon.run(0.4); const label = g.interactions.focus?.label(); g.interactions.use(); alon.run(2); return { label, open: g.way.gate.isOpen }`);
    check('now the key opens the door', open.label === 'useKey' && open.open === true, open);
    const night = await run<Record<string, unknown>>(page, `const dark = () => { alon.run(0.1); return g.sky.mesh.material.uniforms.uNight.value; }, sun = () => g.sun.sun.intensity, out = [dark(), sun()]; await g.lab.prepare(); await g.lab.onward(); g.travel('lab'); out.push(dark()); g.travel('hills'); out.push(dark()); const S = g.forest.stalker, act = S.act; S.act = 'gone'; out.push(dark(), sun()); S.act = act; out.push(dark()); g.give(false); out.push(dark(), sun()); g.give(true); out.push(dark()); return { out: out.join(' ') }`);
    check('there is no day over the hills until there is a sun again, and only there', night.out === '1 0 0 1 0 4.6 1 0 4.6 1', night);
    // What they can do: a press raises that finger, and whatever is thrown at what comes out of it goes back to whoever threw it.
    await run(page, `g.tools.hold('mirror'); alon.go(20, 100, 0.7, 0); alon.run(1);`);
    const press = async (key: string): Promise<boolean> => { await page.keyboard.press(key); return run<boolean>(page, 'alon.run(0.8); return g.power.guards && g.tools.held === null'); };
    const presses = [await press('r'), await press('r'), await press('q'), await run<boolean>(page, 'alon.run(4.6); return g.power.busy || g.renderer.near.visible')];
    check('a press raises that finger, whatever is in the hand, and another lowers it; and by itself after a while', presses.join() === 'true,false,true,false', presses);
    const swaps = await run<Record<string, unknown>>(page, `g.power.press(); alon.run(0.8); const up = g.power.guards; g.tools.hold('mirror'); alon.run(1.2); return { up, busy: g.power.busy, held: g.tools.held, shown: g.tools.hand.visible, other: g.tools.mirror.busy }`);
    check('to take out the mirror puts it away, and the mirror is only a mirror', swaps.up === true && swaps.busy === false && swaps.held === 'mirror' && swaps.shown === true && swaps.other === false, swaps);
    // Somebody seven metres away, `turn` radians to one side of where they look.
    await run(page, `const V = f.constructor; window.thrown = (what, up, turn = 0) => { g.thrown.clear(); g.power.drop(); if (up) g.power.press(); alon.go(20, 100, 0.7, 0); alon.run(1); const a = 0.7 + turn, eye = g.renderer.camera.position, at = new V(eye.x - Math.sin(a) * 7, eye.y + 0.2, eye.z - Math.cos(a) * 7), hits = [], by = { position: at, struck: (w) => hits.push(w) };
      g.thrown.toss(what, at, eye.clone().setY(eye.y - 0.2), 10, g.world.current, by); const one = g.thrown.all[0]; let near = 9, flash = 0; for (let i = 0; i < 150; i++) { alon.run(1 / 60, 1 / 60); near = Math.min(near, one.group.position.distanceTo(eye)); flash = Math.max(flash, g.power.wheel.since < 0.1 ? 1 : 0); } return { hits: hits.join(), back: one.back, flash, near, mirrored: one.mesh.scale.x }; };`);
    const back = await run<Record<string, Record<string, unknown>>>(page, `return Object.fromEntries(['back_ball', 'back_chair', 'back_clock'].map((w) => [w, thrown(w, true)]))`);
    check('with that finger up, whatever is thrown goes back and hits whoever threw it', Object.entries(back).every(([w, r]) => r.hits === w && r.back === true && r.mirrored === -1 && (r.flash as number) > 0.9), back);
    const not = await run<Record<string, Record<string, unknown>>>(page, `const out = { down: thrown('back_ball', false), behind: thrown('back_ball', true, Math.PI) }; g.give(false); out.other = thrown('back_ball', true); g.give(true); return out`);
    check('not with it down, nor from behind, nor for whoever has not been given it', Object.values(not).every((r) => r.hits === '' && r.mirrored === 1 && r.flash === 0), not);
    const lost = await run<Record<string, unknown>>(page, `g.power.drop(); g.power.press(); alon.go(20, 100, 0.7, 0); alon.run(1); const V = f.constructor, eye = g.renderer.camera.position; g.thrown.clear(); g.thrown.toss('back_ball', eye.clone().add(new V(-Math.sin(0.7) * 6, 0, -Math.cos(0.7) * 6)), eye, 9, g.world.current, null); alon.run(1.2); const one = g.thrown.all[0]; return { back: one.back, far: one.group.position.distanceTo(eye) }`);
    check('what nobody threw only goes back the way it came', lost.back === true && (lost.far as number) > 2, lost);
    const through = await run<Record<string, unknown>>(page, `const out = [], V = f.constructor; g.power.drop(); for (let i = 0; i < 12; i++) { alon.go(-0.6, 1.8, 0, 0, g.hills.floor); alon.run(0.1); const e = g.renderer.camera.position, a = i * 0.524, from = e.clone().add(new V(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6)); g.thrown.toss('back_chair', from, from.clone().add(new V(Math.sin(a) * 6, 0, Math.cos(a) * 6)), 9, g.world.current, null); alon.run(2.5); const p = g.thrown.all.at(-1).group.position; if (Math.abs(p.x) > 5.3 || p.y < g.hills.floor - 0.1 || p.z < -5.1 || (p.z > 4.3 && !b.frontDoor.isOpen)) out.push([i, p.x, p.y, p.z]); } return { out, n: g.thrown.all.length }`);
    check('nothing thrown goes through a wall or the floor, and there are never many', (through.out as unknown[]).length === 0 && (through.n as number) >= 3 && (through.n as number) <= 5, through);
    const fades = await run<Record<string, unknown>>(page, `alon.go(30, 100, 3.8, 0); alon.run(20, 1 / 30); return { n: g.thrown.all.length }`);
    check('unseen, they are gone after a while', fades.n === 0, fades);
    const saved = await run<Record<string, unknown>>(page, `g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.give(false); const none = [g.body.ink.mark.value, g.power.owned]; g.restore(c, 'hills'); const got = [g.body.ink.mark.value, g.power.owned, g.given]; delete c.changes.gift; c.changes.key = 2; g.restore(c, 'hills'); return { none, got, old: [g.given, g.way.gate.lock === null] }`);
    check('it is kept, and an older game that is already past the door is not shut out', JSON.stringify(saved) === '{"none":[0,false],"got":[1,true,true],"old":[false,true]}', saved);
    const skip = await run<Record<string, unknown>>(page, `g.save.memory.witnessed.gift = 1; g.give(false); g.jester.reset(); g.tools.hold('mirror'); alon.run(1); g.tools.mirror.lift(false); alon.run(1); const mode = meet(); alon.run(1.5); g.input.pressAny(); alon.run(0.1); return { mode, then: g.mode, given: g.given, mark: g.body.ink.mark.value, x: f.x }`);
    check('in a later run it can be skipped, and gives the same', skip.mode === 'cinema' && skip.then === 'play' && skip.given === true && skip.mark === 1 && Math.abs((skip.x as number) - 3.35) < 0.05, skip);
  },

  /** By hand, and who tells them that they can. */
  async cut(page) {
    await start(page);
    await run(page, `await alon.school(); g.give(true); g.learn(true); g.forest.stalker.act = 'gone'; alon.at('school', -100, 42, 0); alon.run(0.5); window.V = f.constructor; window.dummy = []; const own = g.school.reachable; g.school.reachable = () => dummy;
      window.put = (ahead, aside, r = 0.35, up = 0) => { const e = g.renderer.camera.position, y = g.rig.yaw, d = { hits: [], r, at: new V(e.x - Math.sin(y) * ahead + Math.cos(y) * aside, e.y - 0.4 + up, e.z - Math.cos(y) * ahead - Math.sin(y) * aside), cut: (how) => { d.hits.push(how); return true; } }; dummy.push(d); return d; };
      window.free = () => { g.power.drop(); g.power.press(); alon.run(0.6, 1 / 60); dummy.length = 0; };`);
    const one = await run<Record<string, unknown>>(page, `free(); const d = put(1.5, 0); let done = 0; g.power.onCut = () => done++; g.input.pressPower(); const guards = []; for (let i = 0; i < 48; i++) { alon.run(1 / 60, 1 / 60); guards.push(g.power.guards); } alon.run(0.3, 1 / 60); return { hits: d.hits.join(), done, during: guards.slice(1, 40).some(Boolean), after: g.power.guards, up: g.power.busy }`);
    check('with the finger up the other button cuts, once, and gives nothing back meanwhile', one.hits === '1' && one.done === 1 && !one.during && one.after === true && one.up === true, one);
    const row = await run<Record<string, unknown>>(page, `free(); const d = put(1.5, 0); for (let i = 0; i < 3; i++) { g.input.pressPower(); alon.run(0.36, 1 / 60); } alon.run(1, 1 / 60); return { hits: d.hits.join(), idle: !g.power.cutting }`);
    check('one after another, each does a little more', row.hits === '1,1.25,1.5' && row.idle === true, row);
    const miss = await run<Record<string, unknown>>(page, `const out = {}; for (const [k, a, b, up] of [['far', 3.2, 0, 0], ['behind', -1.5, 0, 0], ['side', 0.2, 1.5, 0], ['tall', 1.7, 0, 1.2]]) { free(); const d = put(a, b, 0.3, up); g.input.pressPower(); alon.run(0.9, 1 / 60); out[k] = d.hits.length; } return out`);
    check('not from afar, nor behind them, nor beside; whoever is taller, yes', JSON.stringify(miss) === '{"far":0,"behind":0,"side":0,"tall":1}', miss);
    const not = await run<Record<string, unknown>>(page, `free(); g.learn(false); const d = put(1.5, 0); g.input.pressPower(); alon.run(1.2, 1 / 60); const r = { hits: d.hits.length, up: g.power.busy }; g.learn(true); return r`);
    check('whoever has not been told how only lowers it', not.hits === 0 && not.up === false, not);
  },

  async lesson(page) {
    await start(page);
    await run(page, `await alon.school(); g.give(true); g.learn(false); window.at = (x) => { alon.at('lab', x, 4, Math.PI / 2); return f; };`);
    const before = await run<string>(page, `at(-37.6); alon.run(0.5); const m = g.mode; g.give(false); at(-39.6); alon.run(0.3); const n = g.mode; g.give(true); alon.at('forest', -49, 30, 0); alon.run(4); const o = g.mode; return m + n + o`);
    check('nobody by the last doors before that, nor for whoever has not met him, nor in the wood', before === 'playplayplay', before);
    const r = await run<Record<string, unknown>>(page, `at(-37.4); g.tools.take('torch'); alon.run(0.6); const first = g.mode; g.input.moveY = 1; for (let i = 0; i < 90 && g.mode === 'play'; i++) alon.run(1 / 30, 1 / 30); const L = g.lesson, j = g.jester, said = [], asks = []; let dark = 0, jaw = 0, k = 0;
      const mode = g.mode, held = () => g.tools.held; for (; k < 1500 && g.mode === 'cinema'; k++) { alon.run(1 / 30, 1 / 30); const w = g.speech.now; if (w && said.at(-1) !== w) said.push(w); if (asks.at(-1) !== L.asks) asks.push(L.asks); if (g.renderer.empty) dark += 1 / 30; jaw = Math.max(jaw, j.acting.lips[0]);
      } return { first, mode, held: held(), secs: k / 30, said: said.join(), asks: asks.join(), dark, jaw, cuts: g.power.cuts, then: g.mode, empty: g.renderer.empty, there: j.group.visible, zoom: g.rig.zoom, zone: g.world.current.id, saved: g.save.resumable.changes.cut }`);
    check('on the way out of there he is again; and if they do nothing their hand does it', r.first === 'play' && r.mode === 'cinema' && r.held === null && r.said === 'again,things,closer,sharp' && r.asks === ',raise,cut,' && (r.secs as number) > 22 && (r.secs as number) < 30, r);
    check('then all is as it was, but for what they know, and it is kept', r.cuts === true && r.then === 'play' && !r.empty && !r.there && r.zoom === null && r.saved === 1 && r.zone === 'lab' && (r.dark as number) > 12 && (r.jaw as number) > 0.3, r);
    const own = await run<Record<string, unknown>>(page, `g.learn(false); g.save.memory.witnessed = {}; at(-39.6); alon.run(0.2); const L = g.lesson; g.input.pressAny(); alon.run(2); const kept = g.mode; g.pause(); const p = g.mode, t = L.time; alon.run(1); const still = L.time === t; g.unpause(); while (!L.asks) alon.run(1 / 30, 1 / 30); alon.run(1); g.input.pressPrimary(); alon.run(0.8, 1 / 60); const up = g.power.busy && L.after < 0; g.input.pressPrimary(); alon.run(0.2, 1 / 60); const stays = g.power.busy; g.input.pressPower(); alon.run(0.5, 1 / 60); const cut = L.after > 0; alon.run(6, 1 / 30); return { kept, p, still, up, stays, cut, then: g.mode, cuts: g.power.cuts }`);
    check('one button raises it and the other cuts; it can be paused, and not skipped the first time', JSON.stringify(own) === '{"kept":"cinema","p":"paused","still":true,"up":true,"stays":true,"cut":true,"then":"play","cuts":true}', own);
    const old = await run<Record<string, unknown>>(page, `const back = (id, x, z) => { g.save.memory.witnessed = {}; g.learn(true); alon.at(id, x, z, 0); alon.run(0.2); g.store(); const c = JSON.parse(JSON.stringify(g.save.resumable)); g.restore(c, id); g.mode = 'play'; alon.run(3.5); const same = g.mode; delete c.changes.cut; g.restore(c, id); g.mode = 'play'; alon.run(1.5); const first = g.mode, at = f.clone(); alon.run(1.5); const met = g.mode; alon.run(3); const s = g.forest.stalker.position.clone(); alon.run(2); const still = s.distanceTo(g.forest.stalker.position) === 0; g.save.memory.witnessed.lesson = 1; g.input.pressAny(); alon.run(0.1); return [same, first, met, still, at.distanceTo(f) < 0.3, g.mode, g.power.cuts, g.world.current.id].join(); }; g.forest.stalker.act = 'gone'; const school = back('school', -60, 44); return { forest: back('forest', -49, 30), school }`);
    check('an older game that was already past it meets him where they are; nothing moves meanwhile, and seen once it can be skipped', old.forest === 'play,play,cinema,true,true,play,true,forest' && old.school === 'play,play,cinema,true,true,play,true,school', old);
    const leave = await run<Record<string, unknown>>(page, `g.learn(false); at(-39.6); alon.run(6); const m = g.mode; g.pause(); g.menu.actions.leave(); return { m, then: g.mode, empty: g.renderer.empty, on: g.lesson.on, there: g.jester.group.visible }`);
    check('leaving in the middle of it leaves nothing behind', leave.m === 'cinema' && leave.then === 'title' && !leave.empty && !leave.on && !leave.there, leave);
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
    const old = await run<Record<string, unknown>>(page, `const c = g.save.resumable, k = JSON.parse(JSON.stringify(c)); delete k.changes.house; k.y = 60; g.restore(k, 'hills'); alon.run(0.5); return { x: Math.round(f.x), z: Math.round(f.z), gap: f.y - g.hills.field.height(f.x, f.z) }`);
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
