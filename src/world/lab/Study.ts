import { Vector3, type Mesh } from 'three';
import type { SoundId } from '../../audio/library.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { STUDY_LINES, TASK_LINES } from '../../config/strings.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import { Door } from '../hills/Door.ts';
import { LAB_Y, PIT, STUDY, WAYS } from './layout.ts';
import type { SearchServices, Visitor } from './Search.ts';

const S = CONFIG.study, FLOOR = LAB_Y + PIT, SLIDES = 7, BLANK = 5, NOW = 6;

/** Where four of them were taught what there is, with a machine that throws pictures. The last picture in it cannot have been there before. */
export class Study {
  readonly stations: readonly Station[];
  readonly doors: readonly [Door, Door];
  /** Which picture is up, or below 0. */
  slide = -1;
  private readonly s: SearchServices;
  private readonly part: (name: string) => Mesh;
  /** Until whatever comes by itself. */
  private left = 0;
  private then: (() => void) | null = null;

  constructor(part: (name: string) => Mesh, s: SearchServices) {
    this.s = s;
    this.part = part;
    const { interactions, events, audio, physics } = s, w = WAYS.class, { projector: p, desks, teacher: t } = STUDY;
    const leaf = (n: 'a' | 'b'): Door => { const a = n === 'a', d = new Door(part(`leaf_class_${n}`), physics, audio, events, { id: 'lab:class', along: { x: a ? 1 : -1, z: 0 }, swing: a ? 1.5 : -1.5, width: w.half - 0.004, height: w.h, bus: 'indoor', leaf: 0.03, size: 0.45 }); interactions.add(d); return d; };
    this.doors = [leaf('a'), leaf('b')];
    events.on('door:moved', ({ id, open, byPlayer }) => { if (id === 'lab:class') for (const d of this.doors) d.move(open, byPlayer, false); });
    interactions.add({ position: new Vector3(p.x, FLOOR + 0.98, p.z), size: 0.22, label: () => (this.then ? null : 'push'), use: () => this.next() });
    for (const [x, z, lines] of [[t.x - 0.05, t.z + 0.02, STUDY_LINES], [desks[1][0] - 0.24, desks[1][1] + 0.06, TASK_LINES]] as const) interactions.add({ position: new Vector3(x, FLOOR + 0.78, z), size: 0.16, label: () => 'read', use: () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); } });
    this.stations = desks.map(([x, z], i) => seat(events, `lab_desk_${i}`, new Vector3(x, FLOOR + 0.44, z + 0.62), 0, FLOOR, 0.34));
    for (const st of this.stations) interactions.add(st);
    this.reset();
  }
  ajar(id: string): boolean { return id !== 'class' || this.doors.some((d) => d.amount > 0); }
  get moving(): boolean { return this.doors.some((d) => (d.amount > 0 && d.amount < 1) || d.isOpen !== d.amount > 0); }
  save(into: Record<string, number>): void { into['lab:door:class'] = this.doors[0].state; }
  restore(from: Readonly<Record<string, number>>): void { this.reset(); for (const d of this.doors) d.set(from['lab:door:class'] ?? 0); }
  update(dt: number, player: Vector3): void { for (const d of this.doors) d.update(dt, player); }
  reset(): void { for (const d of this.doors) d.set(0); this.slide = -1; this.then = null; this.left = 0; this.show(); }
  private show(): void { for (let i = 0; i < SLIDES; i++) this.part(`slide_${i}`).visible = i === this.slide; }
  private at(id: SoundId, x: number, y: number, z: number, volume: number, rate = 1, near = 2, delay = 0): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x, y: FLOOR + y, z }, volume, rate, near, echo: 0.6, delay }); }
  private after(seconds: number, then: () => void): void { this.left = seconds; this.then = then; }
  private up(i: number): void { this.slide = i; this.show(); this.at('snap', STUDY.projector.x, 1, STUDY.projector.z, 0.7, 0.8); }
  private next(): void {
    if (this.slide < 0) this.at('switch', STUDY.projector.x, 0.9, STUDY.projector.z, 0.7, 1.1);
    this.up(this.slide + 1);
    if (this.slide !== BLANK) return;
    this.after(S.blank, () => {
      this.at('clank', STUDY.projector.x, 1, STUDY.projector.z, 0.5, 1.6);
      this.slide = -1; this.show();
      this.after(S.dark, () => { this.up(NOW); this.at('step_stone', STUDY.projector.x + 0.7, 0.1, STUDY.projector.z + 0.8, 0.5, 0.86, 1.4, 1.5); this.after(S.now, () => { this.slide = -1; this.show(); this.at('switch', STUDY.projector.x, 0.9, STUDY.projector.z, 0.6, 0.8); }); });
    });
  }
  attend(dt: number, _v: Visitor): void {
    if (!this.then || (this.left -= dt) > 0) return;
    const f = this.then; this.then = null; f();
  }
}
