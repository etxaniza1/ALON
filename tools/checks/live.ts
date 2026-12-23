/** Lets the game run by itself for a few seconds, listening to what comes out: `node tools/checks/live.ts [--url=...]` */
import { open } from './browser.ts';

const url = process.argv.find((a) => a.startsWith('--url='))?.slice(6);
const s = await open({ ...(url ? { url } : {}), quality: 'low', width: 320, height: 180 });
const level = (label: string, setup: string, wait: number): Promise<void> => s.page.evaluate(`(async () => {
  const g = alon.game, a = g.audio; ${setup}
  const n = alon.tap ??= (() => { const t = new AnalyserNode(a.context, { fftSize: 32768 }); a.master.connect(t); return t; })();
  await new Promise((r) => setTimeout(r, ${wait}));
  const d = new Float32Array(n.fftSize); n.getFloatTimeDomainData(d);
  return { rms: Math.sqrt(d.reduce((q, v) => q + v * v, 0) / d.length), peak: d.reduce((q, v) => Math.max(q, Math.abs(v)), 0), state: a.context.state };
})()`).then((r) => console.log(label.padEnd(34), JSON.stringify(r)));

await s.page.getByRole('button', { name: 'Begin' }).click();
await s.page.evaluate('alon.game.manual = false; alon.frames = 0; { const f = alon.game.frame.bind(alon.game); alon.game.frame = (d) => { alon.frames++; f(d); }; }');
await level('wind, on the hill', 'g.opening?.skip(); g.speech.reset(); for (const k of ["where", "remember", "hello"]) g.speech.said.add(k);', 6000);
await level('speaking in that wind', `g.speech.said.clear(); g.speech.say('remember'); g.speech.said.add('hello');`, 2300);
await level('indoors, door shut', `g.hills.house.frontDoor.set(0); alon.go(-0.6, 1.8, 0, 0, 6.25);`, 2500);
await level('door opening', `g.hills.house.frontDoor.use();`, 700);
await level('wind stopped, outdoors', `alon.go(60, 100, 0); g.ambience.setWind(0, 0.4);`, 5000);
await level('one step in the silence', `g.events.emit('player:step', { surface: 'grass', running: false, crouching: false, x: 0, y: 0, z: 0 });`, 180);
console.log('frames drawn', await s.page.evaluate('alon.frames'), 'mode', await s.page.evaluate('alon.game.mode'));
const real = s.problems.filter((p) => !p.includes('GL Driver Message'));
console.log(real.length ? real : 'console is clean');
await s.close();
process.exit(0);
