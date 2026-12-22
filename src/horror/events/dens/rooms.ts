import type { HorrorEvent } from '../../types.ts';
import type { DenId } from '../../../world/burrows/layout.ts';
import { been, change, inRoom, inside, unseen } from './common.ts';

/** The furniture is somewhere else. Not much of it, and not far. */
export const furniture = change(
  { id: 'furniture', limit: 2, cooldown: 300, weight: (c) => (been(c, 'parlour') && been(c, 'kitchen') && unseen(c, 'parlour') && unseen(c, 'kitchen') && unseen(c, 'hub') ? 2 : 0) },
  (c) => c.burrows.setMoved(!c.burrows.moved), (c) => inRoom(c, 'parlour', 'hub', 'kitchen'),
);

/** One more bed than there were, made, and turned down. */
export const extraBed = change(
  { id: 'extra_bed', limit: 1, cooldown: 0, rarity: 'uncommon', weight: (c) => (been(c, 'beds') && !c.burrows.hasExtraBed && unseen(c, 'beds') ? 3 : 0) },
  (c) => c.burrows.setExtraBed(true), (c) => inRoom(c, 'beds'), 400,
);

/** The dolls have turned to the door. */
export const dollsTurn = change(
  { id: 'dolls_turn', limit: 1, cooldown: 0, weight: (c) => (been(c, 'shop') && !c.burrows.dollsTurned && unseen(c, 'shop') ? 2.4 : 0) },
  (c) => { c.burrows.setDolls(true); c.touch('dolls'); }, (c) => inRoom(c, 'shop'), 400,
);

/** There is someone in one of the photographs, further back. Each time it is looked at again, less far back. */
export const visitor: HorrorEvent = {
  id: 'visitor', zone: 'burrows', rarity: 'uncommon', limit: 2, cooldown: 420,
  weight: (c) => (been(c, 'portraits') && unseen(c, 'portraits') ? 2.6 : 0),
  begin: (c) => {
    const frames = c.burrows.portraits, i = Math.floor(c.rng() * frames.length), frame = frames[i];
    if (!frame) return null;
    let step = 1, t = 0, was = false;
    frame.setVisitor(1);
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        const here = inRoom(now, 'portraits');
        if (here && !was) this.witnessed = true;
        if (!here && was && unseen(now, 'portraits')) { step++; if (step <= 3) frame.setVisitor(step as 1 | 2 | 3); was = false; }
        else if (here) was = true;
        // At the end nobody has ever been in it.
        if (step > 3) frame.setVisitor(0);
        return step > 3 || t > 420;
      },
      abort: () => frame.setVisitor(0),
    };
  },
};

/** For a while there is weather in one of the rooms, and steps in the grass. */
export const hillsInside: HorrorEvent = {
  id: 'hills_inside', zone: 'burrows', limit: 3, cooldown: 240,
  weight: (c) => 1 + 0.25 * c.traces.flowers,
  begin: (c) => {
    const rooms = (['beds', 'kitchen', 'shop', 'bare', 'portraits'] as DenId[]).filter((id) => unseen(c, id));
    const id = rooms[Math.floor(c.rng() * rooms.length)];
    if (!id) return null;
    const at = inside(id), wind = c.audio.play('wind', { bus: 'indoor', position: at, loop: true, volume: 0, near: 3, lowpass: 1500, echo: 0.3 });
    wind.setVolume(0.75, 5);
    let t = 0, next = 6;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        const d = Math.hypot(now.player.x - at.x, now.player.z - at.z);
        if (d < 14) this.witnessed = true;
        if (t > next && t < 30 && d > 5) { next += 0.72; now.audio.play('step_grass', { bus: 'indoor', position: { x: at.x + Math.sin(t * 0.8) * 1.6, y: at.y - 1.3, z: at.z + Math.cos(t * 0.8) * 1.6 }, near: 2.4, volume: 0.6 }); }
        // It stops at the door, as a conversation would.
        const over = t > 44 || inRoom(now, id);
        if (over) wind.stop(inRoom(now, id) ? 0.12 : 5);
        return over;
      },
      abort: () => wind.stop(0.3),
    };
  },
};

/** The painted windows show another outside. */
export const otherView: HorrorEvent = {
  id: 'other_view', zone: 'burrows', rarity: 'uncommon', limit: 2, cooldown: 300,
  weight: (c) => (unseen(c, 'parlour') && unseen(c, 'kitchen') && unseen(c, 'beds') && been(c, 'parlour') ? 2 : 0),
  begin: (c) => {
    const { view } = c.burrows.light;
    view.value = view.value === 0 ? 1 + Math.floor(c.rng() * 3) : 0;
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) { t += dt; if (inRoom(now, 'parlour', 'kitchen', 'beds')) this.witnessed = true; return t > 90 || (this.witnessed && t > 25); },
      abort: () => {},
    };
  },
};

/** The lamps of the room go out. They come back. */
export const lampsOut: HorrorEvent = {
  id: 'lamps_out', zone: 'burrows', rarity: 'uncommon', limit: 2, cooldown: 360,
  weight: (c) => (inRoom(c, 'parlour', 'kitchen', 'beds', 'shop', 'sets', 'garden', 'portraits') && c.stillFor < 20 ? 1.3 : 0),
  begin: (c) => {
    const id = c.place!.slice(4) as DenId, { burrows, audio } = c, lasts = 7 + c.rng() * 8;
    burrows.dim(id, 0.035, 0.7);
    audio.play('switch', { bus: 'indoor', position: inside(id, 0, 2.4), volume: 0.7, rate: 0.7 });
    let t = 0, lit = false;
    const back = (seconds: number): void => { if (!lit) { lit = true; burrows.dim(id, 1, seconds); } };
    return {
      witnessed: true,
      update(dt, now) {
        t += dt;
        if (t > lasts && !lit) { back(1.6); now.audio.play('switch', { bus: 'indoor', position: inside(id, 0, 2.4), volume: 0.6, rate: 0.8 }); }
        return t > lasts + 3;
      },
      abort: () => back(0.1),
    };
  },
};

/**
 * The pantry opens on a passage, and the passage on a parlour that would not fit under the hill. It
 * lasts for as long as somebody is in there, and not a moment after the door is shut on it again.
 */
export const pantry: HorrorEvent = {
  id: 'pantry', zone: 'burrows', rarity: 'rare', priority: 1, limit: 2, cooldown: 500,
  weight: (c) => (been(c, 'kitchen') && unseen(c, 'kitchen') && !c.burrows.isDeep && !c.burrows.pantry!.isOpen ? 4 : 0),
  begin: (c) => {
    const { burrows } = c, door = burrows.pantry!;
    burrows.setDeep(true);
    // Ajar.
    door.set(0.16);
    let t = 0;
    const behind = (now: typeof c): boolean => now.player.x > 15.4 || now.player.z > 40;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (inRoom(now, 'vast')) this.witnessed = true;
        if (behind(now) || now.observer.sees(door.position) || !unseen(now, 'kitchen')) return false;
        if (t < 240 && !this.witnessed) return false;
        door.set(0);
        burrows.setDeep(false);
        return true;
      },
      abort: (now) => { if (!behind(now)) { door.set(0); burrows.setDeep(false); } },
    };
  },
};
