import { describe, expect, it } from 'vitest';
import { BY_WINDOW, DESKS, END, EMPTY, FIRST_OUT, LAMPS, LEGS, LEG_IDS, LENGTH, ROOM, SHUT, at, inRoom, inSight, intoRoom, legAt, walked, wall } from '../src/world/corridor/layout.ts';

describe('what is behind the blue door', () => {
  it('is one way, each piece starting where the last one ended', () => {
    let s = 0;
    LEG_IDS.forEach((id, i) => {
      const l = LEGS[id], next = LEG_IDS[i + 1];
      expect(l.s).toBeCloseTo(s, 6);
      s += Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]);
      if (next) expect(LEGS[next].from).toEqual(l.to);
    });
    expect(LENGTH).toBeCloseTo(s, 6);
  });

  it('knows how far along a point is', () => {
    for (let s = 0.5; s < LENGTH; s += 1.7) { const p = at(s); expect(Math.abs(walked(p.x, p.z) - s)).toBeLessThan(1.6); expect(legAt(p.x, p.z)).not.toBeNull(); }
  });

  it('cannot be seen from end to end where one world becomes the other', () => {
    const { bend, sill, hall } = LEGS, z = (bend.from[1] + bend.to[1]) / 2;
    for (const dx of [-0.5, 0, 0.5]) for (const dz of [-0.4, 0, 0.4]) {
      expect(inSight(bend.from[0] + dx, z + dz, sill.from[0], sill.from[1])).toBe(false);
      expect(inSight(bend.from[0] + dx, z + dz, hall.from[0], hall.from[1])).toBe(false);
    }
  });

  it('has its doors on its walls and away from its corners', () => {
    for (const d of SHUT) {
      const w = wall(d.s, d.side), { leg } = at(d.s), end = leg.s + Math.hypot(leg.to[0] - leg.from[0], leg.to[1] - leg.from[1]);
      expect(legAt(w.x, w.z)).not.toBeNull();
      expect(d.s - 0.5).toBeGreaterThan(leg.s);
      expect(d.s + 0.5).toBeLessThan(end);
    }
  });

  it('has one desk without a chair, in a room that can be seen into from its door', () => {
    expect(DESKS.every((d) => inRoom(d.x, d.z, -0.4))).toBe(true);
    expect(inRoom(EMPTY.x, EMPTY.z)).toBe(true);
    expect(legAt(BY_WINDOW.x, BY_WINDOW.z)).toBe('school');
    expect(inSight(LEGS.school.from[0], ROOM.door.z, ROOM.x0 + 1, ROOM.door.z)).toBe(true);
    expect(inSight(LEGS.school.from[0], 22, ROOM.x0 + 1, 22)).toBe(false);
  });

  it('keeps a lamp lit by its last doors', () => {
    expect(LAMPS.filter((l) => l.s >= FIRST_OUT).length).toBeGreaterThan(5);
    expect(LENGTH - LAMPS.at(-1)!.s).toBeLessThan(7);
    expect(END.z).toBe(LEGS.school.to[1]);
  });

  it('draws the room and the last leg whenever there is a line to them', () => {
    let n = 0, lines = 0, missed = 0;
    const random = (): number => { const v = Math.sin(++n * 127.1) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 6000; i++) {
      const p = at(random() * LENGTH), side = (random() * 2 - 1) * (p.leg.w - 0.3), x = p.x - p.dz * side, z = p.z + p.dx * side;
      const tx = ROOM.x0 + 0.3 + random() * (ROOM.x1 - ROOM.x0 - 0.6), tz = ROOM.z0 + 0.3 + random() * (ROOM.z1 - ROOM.z0 - 0.6);
      if (inSight(x, z, tx, tz)) { lines++; if (!intoRoom(x, z)) missed++; }
    }
    expect(lines).toBeGreaterThan(30);
    expect(missed).toBe(0);
    expect(intoRoom(-20, 5.2)).toBe(false);
  });
});
