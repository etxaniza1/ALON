import { TAU } from '../core/math.ts';
import type { Rng } from '../core/rng.ts';

/** Building blocks for the synthesised sound library. Everything works on plain sample arrays. */

export type Signal = Float32Array<ArrayBuffer>;

export const silence = (seconds: number, rate: number): Signal => new Float32Array(Math.ceil(seconds * rate));

export const whiteNoise = (n: number, rng: Rng): Signal => new Float32Array(n).map(() => rng() * 2 - 1);

/** Voss-style pink noise: closer to moving air than white. */
export const pinkNoise = (n: number, rng: Rng): Signal => {
  const out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = rng() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
  }
  return out;
};

export type FilterKind = 'low' | 'high' | 'band';

/** Biquad with a cutoff that may move over time. */
export const filter = (x: Signal, rate: number, kind: FilterKind, freq: number | ((t: number) => number), q = 0.707): Signal => {
  const out = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  const set = (f: number): void => {
    const w = (TAU * Math.min(Math.max(f, 10), rate * 0.45)) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (kind === 'low') { b1 = (1 - c) / a0; b0 = b2 = b1 / 2; }
    else if (kind === 'high') { b1 = -(1 + c) / a0; b0 = b2 = -b1 / 2; }
    else { b0 = al / a0; b1 = 0; b2 = -b0; }
    a1 = (-2 * c) / a0;
    a2 = (1 - al) / a0;
  };
  if (typeof freq === 'number') set(freq);
  for (let i = 0; i < x.length; i++) {
    if (typeof freq !== 'number' && (i & 31) === 0) set(freq(i / rate));
    const v = x[i]!, y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
};

export const shape = (x: Signal, rate: number, env: (t: number) => number): Signal => x.map((v, i) => v * env(i / rate));

/** Attack then exponential decay. */
export const strike = (attack: number, decay: number) => (t: number): number =>
  t < 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay);

export const mixInto = (target: Signal, source: Signal, at: number, gain: number, rate: number): Signal => {
  const o = Math.floor(at * rate);
  for (let i = 0; i < source.length && i + o < target.length; i++) if (i + o >= 0) target[i + o]! += source[i]! * gain;
  return target;
};

export interface Mode { f: number; decay: number; gain: number }

/** Something solid being hit: a bank of decaying partials. */
export const ring = (seconds: number, rate: number, modes: readonly Mode[]): Signal => {
  const out = silence(seconds, rate);
  for (const m of modes) {
    const k = 2 * Math.cos((TAU * m.f) / rate) * Math.exp(-1 / (m.decay * rate)), r = -Math.exp(-2 / (m.decay * rate));
    let a = 0, b = Math.sin((TAU * m.f) / rate) * m.gain;
    for (let i = 0; i < out.length; i++) {
      out[i]! += b;
      const c = k * b + r * a;
      a = b; b = c;
    }
  }
  return out;
};

/** Run a driving signal through resonances, as a wooden panel does with a hinge. */
export const body = (x: Signal, rate: number, modes: readonly { f: number; q: number; gain: number }[]): Signal => {
  const out = new Float32Array(x.length);
  for (const m of modes) mixInto(out, filter(x, rate, 'band', m.f, m.q), 0, m.gain, rate);
  return out;
};

/** A dry hinge: friction catching and letting go at an uneven, sliding rate. */
export const stickSlip = (seconds: number, rate: number, rng: Rng, pitch: (t: number) => number, grit: number): Signal => {
  const out = silence(seconds, rate);
  let phase = 0, jitter = 1;
  for (let i = 0; i < out.length; i++) {
    phase += (pitch(i / rate) * jitter) / rate;
    if (phase >= 1) {
      phase -= 1;
      jitter = 1 + (rng() - 0.5) * grit;
      out[i] = 0.6 + rng() * 0.4;
      if (i + 1 < out.length) out[i + 1] = -0.5;
    }
  }
  return out;
};

export const normalise = (x: Signal, peak: number): Signal => {
  let m = 1e-9;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return x.map((v) => (v / m) * peak);
};

/** Short fades so that nothing clicks. */
export const tidy = (x: Signal, rate: number, fadeOut = 0.01): Signal => {
  const a = Math.min(x.length, Math.floor(rate * 0.001)), b = Math.min(x.length, Math.floor(rate * fadeOut));
  for (let i = 0; i < a; i++) x[i]! *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i]! *= i / b;
  return x;
};

/** Cross-fade the end into the start, for seamless loops. */
export const loop = (x: Signal, rate: number, overlap: number): Signal => {
  const o = Math.floor(overlap * rate), n = x.length - o, out = x.slice(0, n);
  for (let i = 0; i < o; i++) {
    const t = i / o;
    out[i] = x[i]! * Math.sqrt(t) + x[n + i]! * Math.sqrt(1 - t);
  }
  return out;
};
