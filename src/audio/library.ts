import { TAU, clamp01, smoothstep } from '../core/math.ts';
import { createRng, range, type Rng } from '../core/rng.ts';
import {
  body, filter, loop, mixInto, normalise, pinkNoise, ring, shape, silence, stickSlip, strike, tidy, whiteNoise, type Signal,
} from './dsp.ts';

/**
 * The whole sound library, synthesised at start-up. No recordings, no downloads, nothing licensed.
 * Each entry returns one or more takes; the engine never plays the same take twice in a row.
 */
type Recipe = (rate: number, rng: Rng) => Signal[];

const takes = (n: number, f: (i: number) => Signal): Signal[] => Array.from({ length: n }, (_, i) => f(i));

/** Dry stalks folding under a shoe: many tiny grains under one soft push. */
const grassStep = (rate: number, rng: Rng): Signal => {
  const out = silence(0.42, rate);
  const press = shape(filter(whiteNoise(out.length, rng), rate, 'band', range(rng, 380, 560), 0.8), rate, (t) => smoothstep(0, 0.035, t) * Math.exp(-t / 0.075));
  mixInto(out, press, 0, 1.3, rate);
  const grains = 34 + Math.floor(rng() * 16);
  for (let i = 0; i < grains; i++) {
    const at = Math.abs(rng() + rng() - 0.75) * 0.24, len = range(rng, 0.004, 0.02);
    const g = shape(filter(whiteNoise(Math.floor(len * 4 * rate), rng), rate, 'band', range(rng, 2200, 6800), 1.6), rate, strike(0.001, len));
    mixInto(out, g, at, range(rng, 0.15, 0.7) * Math.exp(-at * 6), rate);
  }
  mixInto(out, shape(filter(whiteNoise(out.length, rng), rate, 'low', 110), rate, strike(0.008, 0.04)), 0.01, 1.4, rate);
  return tidy(normalise(out, range(rng, 0.5, 0.62)), rate, 0.05);
};

const hardStep = (rate: number, rng: Rng, modes: [number, number, number][], scuff: number, bright: number): Signal => {
  const out = silence(0.4, rate);
  const detune = range(rng, 0.94, 1.06);
  mixInto(out, ring(0.4, rate, modes.map(([f, d, g]) => ({ f: f * detune * range(rng, 0.98, 1.02), decay: d, gain: g }))), 0.004, 1, rate);
  mixInto(out, shape(filter(whiteNoise(Math.floor(0.1 * rate), rng), rate, 'low', bright), rate, strike(0.001, 0.012)), 0, 0.9, rate);
  const toe = range(rng, 0.07, 0.1);
  mixInto(out, shape(filter(whiteNoise(Math.floor(0.12 * rate), rng), rate, 'band', bright * 0.8, 0.7), rate, strike(0.012, 0.025)), toe, scuff, rate);
  return tidy(normalise(out, range(rng, 0.46, 0.58)), rate, 0.05);
};

const hinge = (rate: number, rng: Rng, seconds: number, from: number, to: number): Signal => {
  const wobble = rng() * 10;
  const pitch = (t: number): number => {
    const k = clamp01(t / seconds);
    return from + (to - from) * k + 22 * Math.sin(t * 5.2 + wobble) + 9 * Math.sin(t * 13 + wobble * 2);
  };
  const s = body(stickSlip(seconds, rate, rng, pitch, 0.16), rate, [
    { f: 430, q: 6, gain: 1 }, { f: 910, q: 9, gain: 0.9 }, { f: 1480, q: 11, gain: 0.55 }, { f: 2600, q: 8, gain: 0.25 }, { f: 190, q: 4, gain: 0.5 },
  ]);
  return shape(s, rate, (t) => smoothstep(0, 0.12, t) * (1 - smoothstep(seconds - 0.25, seconds, t)) * (0.55 + 0.45 * Math.sin(t * 3.1 + wobble) ** 2));
};

const latch = (rate: number, rng: Rng): Signal => {
  const out = silence(0.25, rate);
  for (const [at, g] of [[0, 0.6], [0.055, 1]] as const) {
    mixInto(out, ring(0.18, rate, [{ f: 2350, decay: 0.012, gain: 0.5 }, { f: 3900, decay: 0.008, gain: 0.35 }, { f: 820, decay: 0.02, gain: 0.5 }]), at, g, rate);
    mixInto(out, shape(whiteNoise(Math.floor(0.02 * rate), rng), rate, strike(0.0005, 0.003)), at, 0.4 * g, rate);
  }
  return out;
};

const thud = (rate: number, rng: Rng, f: number, decay: number): Signal => {
  const out = silence(decay * 6 + 0.1, rate);
  mixInto(out, ring(decay * 6, rate, [{ f, decay, gain: 1 }, { f: f * 1.62, decay: decay * 0.6, gain: 0.6 }, { f: f * 2.71, decay: decay * 0.35, gain: 0.35 }, { f: f * 4.4, decay: decay * 0.2, gain: 0.2 }]), 0, 1, rate);
  mixInto(out, shape(filter(whiteNoise(Math.floor(0.1 * rate), rng), rate, 'low', 900), rate, strike(0.001, 0.014)), 0, 0.8, rate);
  return out;
};

const sandStep = (rate: number, rng: Rng): Signal => {
  const out = silence(0.4, rate);
  mixInto(out, shape(filter(whiteNoise(out.length, rng), rate, 'band', range(rng, 1500, 2300), 0.6), rate, (t) => smoothstep(0, 0.03, t) * Math.exp(-t / 0.07)), 0, 1, rate);
  mixInto(out, shape(filter(whiteNoise(out.length, rng), rate, 'low', 160), rate, strike(0.006, 0.035)), 0, 1.6, rate);
  return tidy(normalise(out, 0.45), rate, 0.05);
};

const waterStep = (rate: number, rng: Rng): Signal => {
  const out = silence(0.7, rate);
  mixInto(out, shape(filter(whiteNoise(out.length, rng), rate, 'band', (t) => 700 + 1500 * Math.exp(-t / 0.08), 0.7), rate, (t) => smoothstep(0, 0.03, t) * Math.exp(-t / 0.13)), 0, 1, rate);
  // Bubbles: short tones that rise as they close.
  for (let i = 0; i < 9; i++) {
    const f = range(rng, 420, 1300), len = range(rng, 0.02, 0.06), at = range(rng, 0.03, 0.42), b = silence(len * 3, rate);
    let phase = 0;
    for (let k = 0; k < b.length; k++) { const t = k / rate; phase += (f * (1 + t * 6)) / rate; b[k] = Math.sin(TAU * phase) * Math.exp(-t / len) * smoothstep(0, 0.002, t); }
    mixInto(out, b, at, range(rng, 0.08, 0.3), rate);
  }
  return tidy(normalise(out, 0.55), rate, 0.1);
};

/** Semitones from A4, one per beat, null for a rest. It never comes to the note it is heading for. */
const TUNE: readonly (number | null)[] = [3, 7, 10, 8, null, 7, 3, 5, 7, 5, null, null, 3, 7, 10, 12, null, 10, 7, 8, 5, 2, null, null, null, null];

const musicBox = (rate: number, rng: Rng): Signal => {
  const beat = 0.56, out = silence(TUNE.length * beat, rate);
  const note = (semitone: number, at: number, gain: number): void => {
    const f = 880 * 2 ** (semitone / 12) * range(rng, 0.997, 1.003);
    mixInto(out, ring(2.2, rate, [{ f, decay: 0.5, gain: 1 }, { f: f * 2.01, decay: 0.16, gain: 0.22 }, { f: f * 5.42, decay: 0.05, gain: 0.16 }]), at, gain, rate);
    mixInto(out, shape(whiteNoise(Math.floor(0.012 * rate), rng), rate, strike(0.0004, 0.002)), at, 0.08, rate);
  };
  TUNE.forEach((n, i) => {
    if (n === null) return;
    // The spring is nearly done: every note is a little later than it should be.
    const at = i * beat + 0.02 + 0.03 * Math.sin(i * 1.3) + rng() * 0.02;
    note(n, at, range(rng, 0.7, 1));
    if (i % 6 === 0) note(n - 12, at + 0.01, 0.5);
  });
  return tidy(normalise(out, 0.6), rate, 0.4);
};

/** One pair of hands, meeting once. */
const clap = (rate: number, rng: Rng): Signal => {
  const f = range(rng, 750, 1900), out = silence(0.09, rate);
  mixInto(out, shape(filter(whiteNoise(out.length, rng), rate, 'band', f, 1.1), rate, strike(0.0006, range(rng, 0.006, 0.014))), 0, 1, rate);
  mixInto(out, shape(filter(whiteNoise(out.length, rng), rate, 'low', 420), rate, strike(0.0008, 0.007)), 0, 0.5, rate);
  return out;
};

/** A full house, from a tape. It swells, holds, and is faded out by somebody's hand. */
const applause = (rate: number, rng: Rng): Signal => {
  const seconds = 6.5, out = silence(seconds, rate), hands = takes(18, () => clap(rate, rng));
  for (let person = 0; person < 34; person++) {
    const pace = range(rng, 0.19, 0.29), level = range(rng, 0.12, 0.6);
    for (let t = range(rng, 0, 0.5); t < seconds - 0.2; t += pace * range(rng, 0.9, 1.12)) mixInto(out, hands[Math.floor(rng() * hands.length)]!, t, level * smoothstep(0, 0.9, t) * (1 - smoothstep(4.6, 6.4, t)), rate);
  }
  const tape = filter(filter(out, rate, 'low', 4200), rate, 'high', 260);
  return tidy(normalise(mixInto(tape, shape(pinkNoise(tape.length, rng), rate, (t) => 0.02 * (1 - smoothstep(6, 6.5, t))), 0, 1, rate), 0.7), rate, 0.1);
};

/** Eight bars that open a programme. The last chord is missing its third. */
const jingle = (rate: number, rng: Rng): Signal => {
  const beat = 0.21, out = silence(6.2, rate), tune = [0, 4, 7, null, 9, 7, 4, null, 5, 9, 12, null, 11, 7, 2, null, 0, 4, 7, 12, null, 7, 12, null], bass = [-24, -17, -19, -17, -24, -12];
  const reed = (semi: number, at: number, len: number, gain: number): void => {
    const f = 523.25 * 2 ** (semi / 12), x = silence(len + 0.08, rate);
    for (let i = 0; i < x.length; i++) { const t = i / rate, v = f * t * (1 + 0.0012 * Math.sin(t * 34)); x[i] = (Math.sin(TAU * v) + 0.42 * Math.sin(TAU * 2 * v) + 0.3 * Math.sin(TAU * 3 * v) + 0.14 * Math.sin(TAU * 5 * v)) * smoothstep(0, 0.012, t) * (1 - smoothstep(len, len + 0.07, t)); }
    mixInto(out, x, at, gain, rate);
  };
  tune.forEach((n, i) => { if (n !== null) { reed(n, i * beat, beat * 0.85, 0.5); mixInto(out, ring(0.5, rate, [{ f: 1046.5 * 2 ** (n / 12), decay: 0.14, gain: 0.5 }]), i * beat, 0.5, rate); } });
  bass.forEach((n, i) => { reed(n, i * beat * 4, beat * 1.4, 0.5); mixInto(out, shape(filter(whiteNoise(Math.floor(0.08 * rate), rng), rate, 'high', 4200), rate, strike(0.001, 0.02)), i * beat * 4 + beat * 2, 0.25, rate); });
  for (const n of [0, 7, 12]) reed(n, tune.length * beat, 0.8, 0.32);
  return tidy(normalise(filter(out, rate, 'low', 5200), 0.6), rate, 0.1);
};

/** Three birds on a loop of tape, and the place where it was joined. */
const tapeBirds = (rate: number, rng: Rng): Signal => {
  const out = silence(7, rate);
  for (const [at, f, n] of [[0.4, 3100, 4], [2.1, 2500, 2], [2.9, 3100, 4], [4.6, 3900, 6], [5.7, 2500, 2]] as const)
    for (let k = 0; k < n; k++) {
      const x = silence(0.1, rate);
      let phase = 0;
      for (let i = 0; i < x.length; i++) { const t = i / rate; phase += (f * (1 + 0.28 * Math.sin((t / 0.09) * Math.PI) - 0.1 * k)) / rate; x[i] = Math.sin(TAU * phase) * Math.sin(Math.min(1, t / 0.09) * Math.PI) ** 2; }
      mixInto(out, x, at + k * 0.13, 0.5 - 0.05 * k, rate);
    }
  mixInto(out, filter(pinkNoise(out.length, rng), rate, 'band', 2600, 0.5), 0, 0.09, rate);
  mixInto(out, shape(whiteNoise(Math.floor(0.03 * rate), rng), rate, strike(0.0004, 0.004)), 6.9, 0.35, rate);
  return tidy(normalise(filter(out, rate, 'high', 700), 0.5), rate, 0.01);
};

const RECIPES = {
  wind: (rate, rng) => takes(2, () => normalise(loop(pinkNoise(Math.floor(13 * rate), rng), rate, 1.5), 0.9)),
  step_grass: (rate, rng) => takes(8, () => grassStep(rate, rng)),
  step_wood: (rate, rng) => takes(6, () => hardStep(rate, rng, [[96, 0.05, 1], [173, 0.04, 0.8], [312, 0.025, 0.5], [540, 0.014, 0.3]], 0.16, 1900)),
  step_tile: (rate, rng) => takes(5, () => hardStep(rate, rng, [[210, 0.012, 0.5], [1240, 0.01, 0.3], [2330, 0.007, 0.2]], 0.3, 4200)),
  step_stone: (rate, rng) => takes(5, () => hardStep(rate, rng, [[130, 0.016, 0.8], [720, 0.008, 0.25]], 0.42, 3000)),
  step_carpet: (rate, rng) => takes(5, () => hardStep(rate, rng, [[82, 0.035, 1], [140, 0.02, 0.5]], 0.12, 520)),
  land: (rate, rng) => takes(2, () => tidy(normalise(mixInto(thud(rate, rng, 64, 0.05), grassStep(rate, rng), 0, 0.9, rate), 0.7), rate, 0.05)),
  door_open: (rate, rng) => takes(3, () => {
    const out = silence(2.1, rate);
    mixInto(out, latch(rate, rng), 0, 0.5, rate);
    mixInto(out, normalise(hinge(rate, rng, 1.55, range(rng, 62, 84), range(rng, 120, 165)), 0.6), 0.16, 1, rate);
    return tidy(normalise(out, 0.6), rate, 0.1);
  }),
  door_close: (rate, rng) => takes(3, () => {
    const out = silence(2.0, rate);
    mixInto(out, normalise(hinge(rate, rng, 1.0, range(rng, 125, 160), range(rng, 58, 74)), 0.45), 0, 1, rate);
    mixInto(out, normalise(thud(rate, rng, 74, 0.075), 0.9), 1.0, 1, rate);
    mixInto(out, latch(rate, rng), 1.03, 0.45, rate);
    return tidy(normalise(out, 0.75), rate, 0.1);
  }),
  paper: (rate, rng) => takes(3, () => {
    const out = silence(0.6, rate);
    for (let i = 0; i < 46; i++) {
      const at = rng() ** 1.4 * 0.45, len = range(rng, 0.002, 0.014);
      mixInto(out, shape(filter(whiteNoise(Math.floor(len * 5 * rate), rng), rate, 'band', range(rng, 1800, 7500), 1.2), rate, strike(0.0008, len)), at, range(rng, 0.1, 1), rate);
    }
    return tidy(normalise(out, 0.4), rate, 0.05);
  }),
  tick: (rate, rng) => takes(2, (i) => tidy(normalise(mixInto(
    ring(0.12, rate, [{ f: i ? 1720 : 2050, decay: 0.009, gain: 1 }, { f: i ? 3300 : 3900, decay: 0.005, gain: 0.5 }, { f: 410, decay: 0.02, gain: 0.35 }]),
    shape(whiteNoise(Math.floor(0.01 * rate), rng), rate, strike(0.0003, 0.0015)), 0, 0.3, rate), 0.5), rate)),
  hum: (rate, rng) => takes(1, () => {
    const x = silence(4, rate);
    for (let i = 0; i < x.length; i++) {
      const t = i / rate;
      x[i] = Math.sin(TAU * 50 * t) * 0.5 + Math.sin(TAU * 100 * t + 0.4) * 0.4 + Math.sin(TAU * 150 * t) * 0.16 + Math.sin(TAU * 200.5 * t) * 0.14 * (1 + 0.3 * Math.sin(TAU * 0.5 * t));
    }
    return normalise(loop(mixInto(x, filter(pinkNoise(x.length, rng), rate, 'band', 340, 1.2), 0, 0.5, rate), rate, 0.5), 0.6);
  }),
  room: (rate, rng) => takes(1, () => normalise(loop(filter(filter(pinkNoise(Math.floor(9 * rate), rng), rate, 'low', 190), rate, 'low', 260), rate, 1), 0.7)),
  tv_click: (rate, rng) => takes(1, () => tidy(normalise(mixInto(latch(rate, rng), thud(rate, rng, 210, 0.02), 0.05, 0.8, rate), 0.6), rate)),
  /** An untuned set: line whistle, mains, and the sound of a lawn that is not outside. */
  tv: (rate, rng) => takes(1, () => {
    const n = Math.floor(6 * rate), hiss = filter(pinkNoise(n, rng), rate, 'band', (t) => 900 + 420 * Math.sin((t * TAU) / 6), 0.6);
    const out = silence(6, rate);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      out[i] = hiss[i]! * (0.75 + 0.25 * Math.sin((TAU * t) / 3)) + Math.sin(TAU * 50 * t) * 0.05 + Math.sin(TAU * 100 * t) * 0.035 + Math.sin(TAU * 10400 * t) * 0.006;
    }
    return normalise(loop(out, rate, 0.8), 0.45);
  }),
  knock: (rate, rng) => takes(2, () => {
    const out = silence(1.6, rate);
    [0, 0.42, 0.79].forEach((at, i) => mixInto(out, thud(rate, rng, 118 + rng() * 6, 0.04), at + rng() * 0.03, 1 - i * 0.12, rate));
    return tidy(normalise(out, 0.8), rate, 0.1);
  }),
  step_sand: (rate, rng) => takes(5, () => sandStep(rate, rng)),
  step_water: (rate, rng) => takes(6, () => waterStep(rate, rng)),
  /** A handle that is turned, and a door that does not move. */
  locked: (rate, rng) => takes(3, () => {
    const out = silence(0.9, rate);
    for (const [at, g] of [[0, 0.6], [0.13, 1], [0.27, 0.8], [0.38, 0.45]] as const) {
      mixInto(out, latch(rate, rng), at + rng() * 0.02, 0.5 * g, rate);
      mixInto(out, thud(rate, rng, range(rng, 140, 170), 0.03), at + 0.015, 0.7 * g, rate);
    }
    return tidy(normalise(out, 0.6), rate, 0.05);
  }),
  /** A key goes in, turns, and a bolt comes back. */
  unlock: (rate, rng) => takes(1, () => {
    const out = silence(1.5, rate), teeth = [{ f: 3150, decay: 0.012, gain: 0.5 }, { f: 5200, decay: 0.007, gain: 0.35 }];
    for (let i = 0; i < 5; i++) mixInto(out, ring(0.08, rate, teeth), 0.03 + i * 0.035 + rng() * 0.008, 0.3, rate);
    mixInto(out, latch(rate, rng), 0.55, 0.5, rate);
    mixInto(out, thud(rate, rng, 205, 0.045), 0.74, 1, rate);
    mixInto(out, ring(0.5, rate, [{ f: 1180, decay: 0.06, gain: 0.4 }, { f: 2710, decay: 0.03, gain: 0.25 }]), 0.74, 0.5, rate);
    return tidy(normalise(out, 0.6), rate, 0.05);
  }),
  /** A key is picked up off a floor. */
  key: (rate, rng) => takes(2, () => {
    const out = silence(0.8, rate);
    for (const at of [0, 0.07, 0.19]) mixInto(out, ring(0.4, rate, [{ f: range(rng, 3300, 3700), decay: 0.07, gain: 0.6 }, { f: range(rng, 5600, 6100), decay: 0.04, gain: 0.4 }, { f: range(rng, 8100, 8700), decay: 0.02, gain: 0.25 }]), at, 1 - at * 2.4, rate);
    return tidy(normalise(out, 0.45), rate, 0.05);
  }),
  /** The bell of a school, over loudspeakers that have been there too long. It stops before its last note. */
  chime: (rate, rng) => takes(1, () => {
    const out = silence(13, rate);
    [[0, 659.3], [0.85, 554.4], [1.7, 493.9], [2.55, 370], [4.6, 370], [5.45, 493.9], [6.3, 554.4]].forEach(([at, f]) => {
      mixInto(out, ring(5, rate, [{ f: f! * 0.5, decay: 1.1, gain: 0.35 }, { f: f!, decay: 1.4, gain: 0.8 }, { f: f! * 2.01, decay: 0.7, gain: 0.4 }, { f: f! * 2.99, decay: 0.4, gain: 0.2 }, { f: f! * 4.23, decay: 0.15, gain: 0.12 }]), at!, 0.6, rate);
    });
    mixInto(out, filter(pinkNoise(out.length, rng), rate, 'band', 1800, 0.5), 0, 0.03, rate);
    return tidy(normalise(filter(filter(out, rate, 'high', 320), rate, 'low', 3600), 0.7), rate, 0.3);
  }),
  /** A music box, made for nobody in particular. */
  melody: (rate, rng) => takes(1, () => musicBox(rate, rng)),
  /** A heavy old diesel, ticking over. */
  bus_engine: (rate, rng) => takes(1, () => {
    const n = Math.floor(5 * rate), x = silence(5, rate);
    // Whole cycles in four seconds, so that the loop closes.
    for (let i = 0; i < n; i++) {
      const t = i / rate, p = (t * 11) % 1;
      x[i] = Math.exp(-p * 7) * Math.sin(TAU * 46 * t) + 0.5 * Math.exp(-((p + 0.5) % 1) * 9) * Math.sin(TAU * 68.5 * t) + 0.18 * Math.sin(TAU * 23 * t);
    }
    const rattle = shape(filter(whiteNoise(n, rng), rate, 'band', 620, 1.4), rate, (t) => 0.25 + 0.75 * Math.exp(-((t * 11) % 1) * 6));
    return normalise(loop(mixInto(x, rattle, 0, 0.8, rate), rate, 1), 0.7);
  }),
  bus_doors: (rate, rng) => takes(2, () => {
    const out = silence(1.6, rate);
    mixInto(out, shape(filter(whiteNoise(Math.floor(0.9 * rate), rng), rate, 'high', 1900), rate, (t) => smoothstep(0, 0.02, t) * Math.exp(-t / 0.22)), 0, 0.8, rate);
    mixInto(out, shape(filter(pinkNoise(Math.floor(0.6 * rate), rng), rate, 'band', 500, 1.2), rate, (t) => Math.sin((Math.PI * Math.min(t, 0.6)) / 0.6)), 0.25, 0.8, rate);
    mixInto(out, thud(rate, rng, 92, 0.05), 0.85, 1.2, rate);
    return tidy(normalise(out, 0.7), rate, 0.1);
  }),
  /** Rubber feet and a tiled floor: somebody pulls a chair out, or pushes it in. */
  scrape: (rate, rng) => takes(5, () => {
    const seconds = range(rng, 0.32, 0.6), wobble = rng() * 9, from = range(rng, 210, 300);
    const s = body(stickSlip(seconds, rate, rng, (t) => from + 90 * Math.sin((t / seconds) * Math.PI) + 14 * Math.sin(t * 40 + wobble), 0.3), rate, [{ f: 640, q: 4, gain: 1 }, { f: 1330, q: 7, gain: 0.8 }, { f: 2700, q: 6, gain: 0.35 }, { f: 240, q: 3, gain: 0.7 }]);
    const out = silence(seconds + 0.3, rate);
    mixInto(out, shape(s, rate, (t) => smoothstep(0, 0.03, t) * (1 - smoothstep(seconds - 0.08, seconds, t))), 0, 1, rate);
    mixInto(out, thud(rate, rng, range(rng, 130, 190), 0.025), seconds - 0.04, 0.5, rate);
    return tidy(normalise(out, 0.5), rate, 0.05);
  }),
  switch: (rate, rng) => takes(2, () => tidy(normalise(latch(rate, rng), 0.4), rate)),
  /** Far things. They are made dry; distance and the open-air echo are added when they play. */
  far_metal: (rate, rng) => takes(3, () => tidy(normalise(hinge(rate, rng, range(rng, 1.4, 2.2), range(rng, 210, 260), range(rng, 150, 300)), 0.7), rate, 0.2)),
  far_thud: (rate, rng) => takes(2, () => tidy(normalise(thud(rate, rng, range(rng, 38, 48), 0.2), 0.9), rate, 0.2)),
  /** Neither a horn nor an animal. Kept rare. */
  far_call: (rate, rng) => takes(2, () => {
    const seconds = range(rng, 3.4, 4.4), base = range(rng, 116, 131), out = silence(seconds, rate);
    let p1 = 0, p2 = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate, k = t / seconds;
      const f = base * (1 - 0.05 * k + 0.006 * Math.sin(TAU * 4.1 * t));
      p1 += f / rate; p2 += (f * 1.498) / rate;
      const e = smoothstep(0, 0.35, k) * (1 - smoothstep(0.55, 1, k));
      out[i] = (Math.sin(TAU * p1) + 0.35 * Math.sin(TAU * 2 * p1) + 0.22 * Math.sin(TAU * p2) + 0.12 * Math.sin(TAU * 3 * p1)) * e;
    }
    return tidy(normalise(mixInto(out, shape(filter(pinkNoise(out.length, rng), rate, 'band', 420, 1), rate, (t) => 0.6 * Math.sin((Math.PI * t) / seconds)), 0, 0.5, rate), 0.7), rate, 0.2);
  }),
  /** Something very large, asleep: in, a wait, and out. */
  breath: (rate, rng) => takes(2, () => {
    const n = Math.floor(6.4 * rate), draw = (t: number, from: number, to: number): number => (t < from || t > to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from)) ** 1.4);
    const air = shape(filter(pinkNoise(n, rng), rate, 'band', (t) => (t < 2.6 ? 190 + 70 * t : 330 - 38 * (t - 2.6)), 0.9), rate, (t) => draw(t, 0, 2.5) * 0.7 + draw(t, 3, 6.3));
    const chest = shape(filter(pinkNoise(n, rng), rate, 'low', 85), rate, (t) => draw(t, 3, 6.2));
    return tidy(normalise(mixInto(air, chest, 0, 0.8, rate), 0.6), rate, 0.1);
  }),
  /** From a chest as big as a room, through a mouth that does not close: it begins as air, breaks, and goes down. */
  howl: (rate, rng) => takes(2, () => {
    const seconds = range(rng, 2.3, 2.7), base = range(rng, 74, 84), out = silence(seconds, rate), phase = [0, 0, 0, 0], off = [1, 1.013, 1.498, 2.04];
    for (let i = 0; i < out.length; i++) {
      const t = i / rate, k = t / seconds, f = base * (1 + 0.75 * smoothstep(0, 0.22, k) - 0.8 * smoothstep(0.35, 1, k)) * (1 + 0.03 * Math.sin(TAU * 23 * t) * smoothstep(0.1, 0.4, k));
      let v = 0;
      for (let q = 0; q < 4; q++) { phase[q]! += (f * off[q]!) / rate; v += (2 * (phase[q]! % 1) - 1) * [1, 0.8, 0.5, 0.35][q]!; }
      out[i] = Math.tanh(v * 1.4) * smoothstep(0.02, 0.2, k) * (1 - smoothstep(0.6, 1, k)) * (0.75 + 0.25 * Math.sin(TAU * 31 * t));
    }
    const throat = body(out, rate, [{ f: 340, q: 3, gain: 1 }, { f: 820, q: 5, gain: 0.7 }, { f: 1650, q: 6, gain: 0.35 }, { f: 120, q: 2, gain: 0.9 }]);
    return tidy(normalise(mixInto(throat, shape(filter(pinkNoise(out.length, rng), rate, 'band', (t) => 500 + 900 * Math.exp(-t), 0.7), rate, (t) => smoothstep(0, 0.25, t) * (1 - smoothstep(1.4, seconds, t))), 0, 0.7, rate), 0.85), rate, 0.2);
  }),
  /** A mouth getting ready for a word, and there being none. */
  word: (rate, rng) => takes(3, () => {
    const seconds = range(rng, 1.5, 2.1), base = range(rng, 88, 104), out = silence(seconds, rate);
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate, k = t / seconds;
      phase += (base * (1 + 0.1 * Math.sin(Math.PI * k) + 0.012 * Math.sin(TAU * 5.3 * t))) / rate;
      out[i] = (2 * (phase % 1) - 1) * smoothstep(0.05, 0.4, k) * (1 - smoothstep(0.55, 0.9, k));
    }
    const from = range(rng, 300, 420), voice = body(out, rate, [{ f: from, q: 6, gain: 1 }, { f: from * 2.6, q: 8, gain: 0.45 }, { f: 2500, q: 7, gain: 0.12 }]);
    return tidy(normalise(mixInto(voice, shape(filter(pinkNoise(out.length, rng), rate, 'band', 900, 0.7), rate, (t) => 0.4 * Math.sin((Math.PI * t) / seconds)), 0, 0.5, rate), 0.6), rate, 0.15);
  }),
  birds: (rate, rng) => takes(1, () => tapeBirds(rate, rng)),
  applause: (rate, rng) => takes(2, () => applause(rate, rng)),
  jingle: (rate, rng) => takes(1, () => jingle(rate, rng)),
  /** Large rubber shoes on a clean floor. */
  step_squeak: (rate, rng) => takes(4, () => {
    const out = hardStep(rate, rng, [[74, 0.05, 1], [128, 0.03, 0.6]], 0.2, 800), x = silence(0.16, rate), f = range(rng, 620, 880);
    let phase = 0;
    for (let i = 0; i < x.length; i++) { const t = i / rate; phase += (f * (1 + 1.6 * t + 0.03 * Math.sin(t * 700))) / rate; x[i] = (2 * (phase % 1) - 1) * Math.sin((Math.PI * t) / 0.16) ** 1.5; }
    return tidy(normalise(mixInto(out, filter(x, rate, 'band', f * 2, 1.4), 0.05, 0.35, rate), 0.6), rate, 0.05);
  }),
  /** Between stations. */
  static: (rate, rng) => takes(1, () => {
    const n = Math.floor(6 * rate), a = filter(whiteNoise(n, rng), rate, 'band', (t) => 1700 + 700 * Math.sin((t * TAU) / 3), 0.7);
    for (let i = 0; i < n; i++) { const t = i / rate; a[i] = a[i]! * (0.7 + 0.3 * Math.sin(TAU * 0.5 * t)) + 0.05 * Math.sin(TAU * (940 * t + 14 * Math.sin((TAU * t) / 3))); }
    for (let k = 0; k < 26; k++) mixInto(a, shape(whiteNoise(Math.floor(0.02 * rate), rng), rate, strike(0.0003, 0.003)), rng() * 5.8, range(rng, 0.2, 0.9), rate);
    return normalise(loop(a, rate, 0.5), 0.5);
  }),
  shutter: (rate, rng) => takes(2, () => {
    const out = silence(1.7, rate);
    mixInto(out, latch(rate, rng), 0, 0.9, rate);
    // The motor that pushes the picture out.
    const n = Math.floor(1.1 * rate), motor = silence(1.1, rate);
    for (let i = 0; i < n; i++) { const t = i / rate; motor[i] = (((t * 178) % 1) - 0.5) * (0.7 + 0.3 * Math.sin(TAU * 22 * t)) * smoothstep(0, 0.05, t) * (1 - smoothstep(0.95, 1.08, t)); }
    mixInto(out, body(motor, rate, [{ f: 720, q: 3, gain: 1 }, { f: 1650, q: 4, gain: 0.6 }]), 0.28, 0.9, rate);
    return tidy(normalise(out, 0.55), rate, 0.1);
  }),
  rub: (rate, rng) => takes(2, () => {
    const out = silence(1.1, rate);
    for (let i = 0; i < 7; i++) mixInto(out, shape(filter(whiteNoise(Math.floor(0.13 * rate), rng), rate, 'band', i % 2 ? 1500 : 1100, 1.1), rate, (t) => Math.sin((Math.PI * Math.min(t, 0.12)) / 0.12)), i * 0.135, 0.8, rate);
    return tidy(normalise(out, 0.5), rate, 0.1);
  }),
  /** One small bell with a pea in it, on something that has only just moved. */
  bell: (rate, rng) => takes(4, () => {
    const out = silence(0.9, rate), f = range(rng, 2350, 2900);
    for (const [at, g] of [[0, 1], [range(rng, 0.05, 0.08), 0.5], [range(rng, 0.12, 0.17), 0.28]] as const)
      mixInto(out, ring(0.7, rate, [{ f, decay: 0.12, gain: 0.7 }, { f: f * 1.52, decay: 0.07, gain: 0.4 }, { f: f * 2.31, decay: 0.045, gain: 0.3 }, { f: f * 3.4, decay: 0.02, gain: 0.15 }]), at, g, rate);
    return tidy(normalise(out, 0.4), rate, 0.1);
  }),
  /** Glass that comes apart slowly and does not fall. */
  splinter: (rate, rng) => takes(2, () => {
    const out = silence(2.2, rate);
    for (let i = 0; i < 26; i++) {
      const at = 1.3 * rng() ** 1.6, f = range(rng, 2600, 7800);
      mixInto(out, ring(0.5, rate, [{ f, decay: range(rng, 0.03, 0.14), gain: 0.6 }, { f: f * 1.47, decay: 0.03, gain: 0.3 }]), at, range(rng, 0.1, 0.6) * (1 - at * 0.5), rate);
      mixInto(out, shape(filter(whiteNoise(Math.floor(0.02 * rate), rng), rate, 'high', 3000), rate, strike(0.0004, 0.002)), at, 0.4, rate);
    }
    return tidy(normalise(out, 0.45), rate, 0.3);
  }),
  /** Air and light going in where neither fits. */
  intake: (rate, rng) => takes(1, () => {
    const n = Math.floor(0.95 * rate), air = shape(filter(pinkNoise(n, rng), rate, 'band', (t) => 260 + 2100 * (t / 0.95) ** 2, 1.4), rate, (t) => (t / 0.95) ** 2), out = silence(1.1, rate);
    let phase = 0;
    for (let i = 0; i < n; i++) { const t = i / rate; phase += (180 + 520 * (t / 0.95) ** 2) / rate; air[i] = air[i]! + 0.16 * Math.sin(TAU * phase) * (t / 0.95) ** 2; }
    mixInto(out, air, 0, 1, rate);
    mixInto(out, ring(0.15, rate, [{ f: 3100, decay: 0.03, gain: 0.5 }, { f: 4700, decay: 0.02, gain: 0.3 }]), 0.93, 0.35, rate);
    return tidy(normalise(out, 0.45), rate, 0.05);
  }),
  /** And coming out again, all at once. */
  giveback: (rate, rng) => takes(2, () => {
    const out = silence(1.1, rate);
    mixInto(out, shape(filter(pinkNoise(out.length, rng), rate, 'band', (t) => 260 + 2600 * Math.exp(-t / 0.11), 0.8), rate, strike(0.004, 0.16)), 0, 1.6, rate);
    mixInto(out, thud(rate, rng, 72, 0.06), 0, 0.7, rate);
    mixInto(out, ring(0.9, rate, [{ f: 1870, decay: 0.2, gain: 0.3 }, { f: 2810, decay: 0.13, gain: 0.22 }, { f: 4990, decay: 0.05, gain: 0.15 }]), 0.004, 0.5, rate);
    return tidy(normalise(out, 0.65), rate, 0.1);
  }),
  /** A thumb and a finger: the slide, the crack of it on the palm, and the hollow of the hand. */
  snap: (rate, rng) => takes(2, () => {
    const out = silence(0.4, rate), k = range(rng, 0.96, 1.05), at = 0.028;
    mixInto(out, shape(filter(whiteNoise(Math.floor(at * rate), rng), rate, 'band', 3400, 0.9), rate, (t) => (t / at) ** 2), 0, 0.12, rate);
    mixInto(out, shape(filter(whiteNoise(Math.floor(0.06 * rate), rng), rate, 'band', 2500 * k, 0.9), rate, strike(0.0004, 0.006)), at, 1.6, rate);
    mixInto(out, ring(0.2, rate, [{ f: 1420 * k, decay: 0.014, gain: 0.8 }, { f: 2260 * k, decay: 0.01, gain: 0.6 }, { f: 3650 * k, decay: 0.006, gain: 0.35 }, { f: 520 * k, decay: 0.012, gain: 0.3 }]), at, 0.8, rate);
    return tidy(normalise(out, 0.85), rate, 0.05);
  }),
  /** Two fingers through a dry crust, and into what is not dry. */
  pierce: (rate, rng) => takes(2, () => {
    const out = silence(0.7, rate);
    mixInto(out, thud(rate, rng, 92, 0.05), 0, 0.9, rate);
    mixInto(out, shape(filter(whiteNoise(Math.floor(0.09 * rate), rng), rate, 'band', 1900, 0.8), rate, strike(0.0006, 0.011)), 0, 1.5, rate);
    for (let i = 0; i < 16; i++) { const at = 0.01 + 0.13 * rng() ** 1.5; mixInto(out, shape(filter(whiteNoise(Math.floor(0.03 * rate), rng), rate, 'band', range(rng, 900, 3800), 2.2), rate, strike(0.0004, range(rng, 0.002, 0.007))), at, range(rng, 0.3, 0.9), rate); }
    for (let i = 0; i < 3; i++) { const from = range(rng, 260, 420), at = 0.05 + 0.085 * i; mixInto(out, shape(filter(pinkNoise(Math.floor(0.2 * rate), rng), rate, 'band', (t) => from + 900 * Math.sin(Math.min(1, t / 0.09) * 3.1), 4), rate, (t) => smoothstep(0, 0.02, t) * Math.exp(-t / 0.035)), at, 1.5 - 0.35 * i, rate); }
    return tidy(normalise(out, 0.8), rate, 0.08);
  }),
  /** And round and round in there. */
  grind: (rate, rng) => takes(1, () => {
    const out = silence(1.5, rate);
    for (let i = 0; i < 150; i++) { const at = 1.28 * rng(), turn = 0.35 + 0.65 * Math.sin(at * 9.5) ** 2; mixInto(out, shape(filter(whiteNoise(Math.floor(0.03 * rate), rng), rate, 'band', range(rng, 500, 2600), 2.4), rate, strike(0.0005, range(rng, 0.002, 0.009))), at, turn * range(rng, 0.15, 0.8), rate); }
    mixInto(out, shape(filter(pinkNoise(out.length, rng), rate, 'band', (t) => 420 + 260 * Math.sin(t * 9.5), 2.5), rate, (t) => 0.7 * Math.sin(t * 9.5) ** 2 * (1 - smoothstep(1.15, 1.35, t))), 0, 1, rate);
    return tidy(normalise(out, 0.5), rate, 0.12);
  }),
  /** Something wooden that hits something else. */
  clatter: (rate, rng) => takes(5, () => {
    const out = silence(0.6, rate), k = range(rng, 0.88, 1.14);
    for (const [at, g] of [[0, 1], [range(rng, 0.04, 0.11), range(rng, 0.2, 0.6)]] as const)
      mixInto(out, ring(0.4, rate, [{ f: 210 * k, decay: 0.05, gain: 1 }, { f: 483 * k, decay: 0.035, gain: 0.7 }, { f: 890 * k, decay: 0.022, gain: 0.45 }, { f: 1610 * k, decay: 0.012, gain: 0.25 }]), at, g, rate);
    mixInto(out, shape(filter(whiteNoise(Math.floor(0.05 * rate), rng), rate, 'low', 3200), rate, strike(0.0008, 0.007)), 0, 0.7, rate);
    return tidy(normalise(out, 0.6), rate, 0.08);
  }),
  /** A ball of steel on tiles. */
  clank: (rate, rng) => takes(4, () => {
    const out = silence(0.8, rate), k = range(rng, 0.92, 1.1);
    let at = 0;
    for (let i = 0; i < 4; i++) {
      mixInto(out, ring(0.35, rate, [{ f: 1180 * k, decay: 0.045, gain: 0.7 }, { f: 2790 * k, decay: 0.03, gain: 0.5 }, { f: 4630 * k, decay: 0.018, gain: 0.3 }, { f: 240, decay: 0.02, gain: 0.8 }]), at, 0.42 ** i, rate);
      at += 0.17 * 0.72 ** i;
    }
    return tidy(normalise(out, 0.55), rate, 0.1);
  }),
  /** Air let go all at once, down a barrel. */
  shot: (rate, rng) => takes(3, () => {
    const out = silence(0.7, rate);
    mixInto(out, thud(rate, rng, 72, 0.05), 0, 1, rate);
    mixInto(out, shape(filter(whiteNoise(Math.floor(0.6 * rate), rng), rate, 'band', (t) => 500 + 2600 * Math.exp(-t / 0.05), 0.7), rate, strike(0.001, 0.07)), 0, 1.1, rate);
    mixInto(out, ring(0.3, rate, [{ f: 640, decay: 0.03, gain: 0.5 }, { f: 1510, decay: 0.02, gain: 0.3 }]), 0.004, 0.6, rate);
    return tidy(normalise(out, 0.75), rate, 0.1);
  }),
  /** A small motor that turns something to look at somebody. */
  servo: (rate) => takes(2, () => {
    const out = silence(0.7, rate);
    let phase = 0;
    for (let i = 0; i < out.length; i++) { const t = i / rate, up = smoothstep(0, 0.08, t) * (1 - smoothstep(0.5, 0.66, t)); phase += (180 + 210 * up) / rate; out[i] = (2 * (phase % 1) - 1) * 0.3 * up + Math.sin(TAU * phase * 3) * 0.12 * up; }
    return tidy(normalise(filter(out, rate, 'low', 2100), 0.35), rate, 0.05);
  }),
  /** Thick glass that takes a blow. */
  glass_crack: (rate, rng) => takes(3, () => {
    const out = silence(1, rate);
    mixInto(out, thud(rate, rng, 150, 0.03), 0, 0.8, rate);
    for (let i = 0; i < 14; i++) { const at = 0.28 * rng() ** 2.2, f = range(rng, 1900, 6400); mixInto(out, ring(0.3, rate, [{ f, decay: range(rng, 0.01, 0.05), gain: 0.7 }, { f: f * 1.63, decay: 0.015, gain: 0.4 }]), at, range(rng, 0.2, 0.8), rate); mixInto(out, shape(filter(whiteNoise(Math.floor(0.02 * rate), rng), rate, 'high', 2600), rate, strike(0.0004, 0.003)), at, 0.8, rate); }
    return tidy(normalise(out, 0.7), rate, 0.2);
  }),
  /** And that gives way: the whole of it, and then what is left of it on the floor. */
  glass_break: (rate, rng) => takes(1, () => {
    const out = silence(2.8, rate);
    mixInto(out, thud(rate, rng, 90, 0.06), 0, 1, rate);
    mixInto(out, shape(filter(whiteNoise(Math.floor(1.2 * rate), rng), rate, 'high', 1900), rate, (t) => smoothstep(0, 0.004, t) * (Math.exp(-t / 0.09) + 0.35 * Math.exp(-t / 0.3))), 0, 1.1, rate);
    for (let i = 0; i < 110; i++) { const at = 1.9 * rng() ** 1.7, f = range(rng, 1700, 8200); mixInto(out, ring(0.35, rate, [{ f, decay: range(rng, 0.02, 0.09), gain: 0.6 }, { f: f * 1.41, decay: 0.02, gain: 0.35 }]), at, range(rng, 0.08, 0.45) * (1 - at * 0.42), rate); }
    return tidy(normalise(out, 0.85), rate, 0.4);
  }),
  /** Two gongs and a clapper between them, for as long as somebody lets it. */
  phone: (rate, rng) => takes(1, () => {
    const out = silence(3.2, rate), gongs = [1180, 1465].map((f) => ring(0.9, rate, [{ f, decay: 0.2, gain: 1 }, { f: f * 2.41, decay: 0.09, gain: 0.5 }, { f: f * 4.1, decay: 0.03, gain: 0.3 }]));
    for (let i = 0; i < 42; i++) mixInto(out, gongs[i % 2]!, i / 21 + rng() * 0.004, range(rng, 0.75, 1) * (i < 2 ? 0.6 : 1), rate);
    return tidy(normalise(filter(out, rate, 'high', 500), 0.6), rate, 0.3);
  }),
  /** What there is on a wire that goes a long way and has nobody at the end of it. */
  wire: (rate, rng) => takes(1, () => {
    const x = silence(5, rate);
    for (let i = 0; i < x.length; i++) { const t = i / rate; x[i] = Math.sin(TAU * 50 * t) * 0.3 + Math.sin(TAU * 150 * t) * 0.12; }
    mixInto(x, filter(filter(pinkNoise(x.length, rng), rate, 'band', 1300, 0.5), rate, 'low', 3000), 0, 1.4, rate);
    for (let i = 0; i < 16; i++) mixInto(x, shape(whiteNoise(Math.floor(0.004 * rate), rng), rate, strike(0.0003, 0.001)), range(rng, 0.6, 4.2), range(rng, 0.1, 0.5), rate);
    return normalise(loop(x, rate, 0.5), 0.5);
  }),
  cloth: (rate, rng) => takes(3, () => tidy(normalise(shape(filter(pinkNoise(Math.floor(0.5 * rate), rng), rate, 'band', 1300, 0.6), rate, (t) => Math.sin((Math.PI * t) / 0.5) ** 2), 0.25), rate, 0.05)),
  /** A wheel that has not been turned for years, and what goes past behind it. */
  valve: (rate, rng) => takes(2, () => {
    const out = silence(3, rate);
    for (const [at, from, to] of [[0, 260, 420], [0.82, 300, 470], [1.6, 330, 500]] as const) mixInto(out, hinge(rate, rng, 0.75, from * range(rng, 0.95, 1.05), to), at, 0.8, rate);
    mixInto(out, shape(filter(pinkNoise(Math.floor(2.9 * rate), rng), rate, 'band', 420, 0.8), rate, (t) => 0.5 * smoothstep(0.4, 1.8, t) * (1 - smoothstep(2, 2.85, t))), 0, 1, rate);
    return tidy(normalise(out, 0.6), rate, 0.1);
  }),
  /** A great deal of water that goes down one hole. */
  pour: (rate, rng) => takes(1, () => {
    const n = Math.floor(7 * rate), low = filter(pinkNoise(n, rng), rate, 'low', 420), high = filter(whiteNoise(n, rng), rate, 'band', (t) => 1100 + 260 * Math.sin((t * TAU) / 3), 0.6), out = silence(7, rate);
    for (let i = 0; i < n; i++) { const t = i / rate; out[i] = low[i]! * 1.2 + high[i]! * 0.34 * (0.75 + 0.25 * Math.sin((TAU * t) / 1.5)); }
    for (let i = 0; i < 46; i++) { const f = range(rng, 130, 420), len = range(rng, 0.03, 0.1), b = silence(len * 3, rate); let phase = 0; for (let k = 0; k < b.length; k++) { const t = k / rate; phase += (f * (1 + t * 3)) / rate; b[k] = Math.sin(TAU * phase) * Math.exp(-t / len) * smoothstep(0, 0.003, t); } mixInto(out, b, range(rng, 0.1, 6.5), range(rng, 0.1, 0.35), rate); }
    return normalise(loop(out, rate, 1), 0.6);
  }),
  /** Something heavy that goes round, evenly, and could do so for ever. */
  turbine: (rate, rng) => takes(1, () => {
    const n = Math.floor(5 * rate), out = silence(5, rate), air = filter(pinkNoise(n, rng), rate, 'band', 340, 0.7);
    // Whole cycles in four seconds, so that the loop closes.
    for (let i = 0; i < n; i++) { const t = i / rate, turn = 0.8 + 0.2 * Math.sin(TAU * 4 * t); out[i] = 0.5 * Math.sin(TAU * 50 * t) * turn + 0.3 * Math.sin(TAU * 100.25 * t) + 0.12 * Math.sin(TAU * 251 * t) * turn + 0.05 * Math.sin(TAU * 602.5 * t) + air[i]! * 0.5 * turn; }
    return normalise(loop(out, rate, 1), 0.6);
  }),
} satisfies Record<string, Recipe>;

export type SoundId = keyof typeof RECIPES;

export const SOUND_IDS = Object.keys(RECIPES) as SoundId[];

export const synthesise = (id: SoundId, rate: number): Signal[] => {
  let seed = 7;
  for (const c of id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  return RECIPES[id](rate, createRng(seed));
};

/** Impulse response: decaying noise that loses its highs as it goes, with a few early echoes. */
export const impulse = (rate: number, seconds: number, brightness: number, early: readonly number[], seed: number): [Signal, Signal] => {
  const make = (s: number): Signal => {
    const rng = createRng(s), n = Math.floor(seconds * rate);
    const tail = shape(filter(whiteNoise(n, rng), rate, 'low', (t) => brightness * Math.exp((-2.2 * t) / seconds) + 200), rate, (t) => Math.exp((-6.2 * t) / seconds) * smoothstep(0, 0.012, t));
    for (const e of early) {
      const i = Math.floor((e + rng() * 0.002) * rate);
      if (i < n) tail[i]! += (rng() > 0.5 ? 1 : -1) * 0.5 * Math.exp((-4 * e) / seconds);
    }
    return tail;
  };
  return [make(seed), make(seed + 1)];
};
