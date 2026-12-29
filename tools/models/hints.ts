import { CHAIR, POST, SIGN, STAKES } from '../../src/world/hills/hints/layout.ts';
import { set } from './kit.ts';
import type { GlbNode } from './glb.ts';
import { merge, type Look, type Mesh } from './mesher.ts';
import { brick, pipe, pitch, roll, shift, spin } from './solid.ts';

/** The few things to be found round the house. Each is modelled at the origin, in metres, standing on y = 0. */
const OLD: Look = { color: '#8f8271', pattern: 13 }, PALE: Look = { color: '#b9ab92', pattern: 13 }, WHITE: Look = { color: '#e9e3d2', pattern: 14 };
const TIN: Look = { color: '#9aa1a3', gloss: 0.5 }, DARK: Look = { color: '#24262a', gloss: 0.6 }, GLASS: Look = { color: '#cfe3da', gloss: 1 }, POURED: Look = { color: '#b7b3a6', pattern: 11 }, HOLE: Look = { color: '#050506' };

const post = (): Mesh => merge(
  spin([[0.17, -0.6], [0.165, 0], [0.12, POST.height - 0.04], [0.09, POST.height], [0, POST.height + 0.01]], OLD, 12),
  brick(-0.05, 0.05, POST.wire - 0.28, POST.wire - 0.16, -POST.arm - 0.12, POST.arm + 0.12, OLD, 0.008),
  ...[-1, 1].flatMap((s) => [
    pipe([[0.06, POST.wire - 0.24, s * 0.42], [0.1, POST.wire - 0.75, 0.02 * s]], 0.012, TIN, 5),
    set(spin([[0.012, 0], [0.012, 0.05], [0.05, 0.05], [0.058, 0.08], [0.035, 0.11], [0.05, 0.13], [0.03, 0.17], [0, 0.175]], GLASS, 10), 0, s * POST.arm, 0, POST.wire - 0.17),
  ]),
  // What one climbs it by, from higher than one reaches.
  ...Array.from({ length: 9 }, (_, i) => pipe([[0, 2.6 + i * 0.46, 0], [0, 2.6 + i * 0.46, (i % 2 ? 1 : -1) * 0.29]], 0.011, TIN, 5)),
);

const sign = (): Mesh => {
  const { half: w, y0, y1 } = SIGN, h = (y1 - y0) / 4;
  return merge(
    ...[-1, 1].map((s) => brick(s * (w - 0.16) - 0.055, s * (w - 0.16) + 0.055, -0.6, y1 + 0.16, -0.13, -0.02, OLD, 0.01)),
    ...[0, 1, 2, 3].map((i) => brick(-w, w, y0 + i * h + 0.004, y0 + (i + 1) * h - 0.004, -0.018, 0.018, WHITE, 0.005)),
  );
};
/** One of the numbers: a tin plate hanging from two nails, from its top edge. */
const plate = (): Mesh => merge(brick(-0.31, 0.31, -0.36, 0, 0, 0.006, { color: '#ebe6d8' }, 0.002), ...[-1, 1].map((s) => pipe([[s * 0.24, -0.02, 0.01], [s * 0.24, 0.02, 0.012], [s * 0.24, 0.024, -0.012]], 0.005, DARK, 5)));

const chair = (): Mesh => {
  const s = CHAIR.seat, w = 0.2;
  return merge(
    brick(-w, w, s - 0.03, s, -0.2, 0.2, PALE, 0.008),
    ...[-1, 1].flatMap((k) => [
      brick(k * 0.17 - 0.018, k * 0.17 + 0.018, -0.12, s - 0.03, -0.18, -0.145, PALE, 0.004),
      shift(pitch(brick(-0.018, 0.018, -0.12, s + 0.42, -0.018, 0.018, PALE, 0.004), 0.07), k * 0.17, 0, 0.165),
      brick(k * 0.17 - 0.011, k * 0.17 + 0.011, 0.16, 0.185, -0.15, 0.17, PALE, 0.003),
    ]),
    ...[0.62, 0.77].map((y) => shift(pitch(brick(-0.16, 0.16, -0.04, 0.04, -0.008, 0.008, PALE, 0.004), 0.07), 0, y, 0.165 + y * 0.07)),
  );
};

const collar = (): Mesh => merge(brick(-0.45, 0.45, -0.5, 0.16, -0.45, 0.45, POURED, 0.025), spin([[0.24, 0.16], [0.24, 0.19], [0.17, 0.2]], TIN, 16));
const flue = (): Mesh => merge(
  spin([[0.16, 0.1], [0.16, 0.62]], TIN, 18),
  ...[0, 1, 2].map((i) => { const a = (i * Math.PI * 2) / 3; return pipe([[Math.cos(a) * 0.15, 0.55, Math.sin(a) * 0.15], [Math.cos(a) * 0.15, 0.8, Math.sin(a) * 0.15]], 0.01, TIN, 5); }),
  spin([[0.155, 0.6], [0.0, 0.6]], HOLE, 18),
  spin([[0, 0.72], [0.29, 0.7], [0.31, 0.72], [0.22, 0.83], [0.08, 0.88], [0, 0.89]], TIN, 20),
);
/** Cut through, as cleanly as the edge of a sheet of paper, and what was over the cut lies beside it. */
const opened = (): Mesh => merge(
  ...[[-0.45, 0.45, -0.45, -0.27], [-0.45, 0.45, 0.27, 0.45], [-0.45, -0.27, -0.27, 0.27], [0.27, 0.45, -0.27, 0.27]].map(([x0, x1, z0, z1]) => brick(x0!, x1!, -0.5, 0.16, z0!, z1!, POURED, 0.006)),
  brick(-0.28, 0.28, 0, 0.035, -0.28, 0.28, HOLE, 0),
  shift(roll(shift(flue(), 0, -0.4, 0), Math.PI / 2 - 0.06), 1.15, 0.2, 0.55),
  shift(roll(brick(-0.26, 0.26, 0, 0.17, -0.26, 0.26, POURED, 0.004), 0.34), -0.85, -0.02, 0.35),
);

const stake = (): Mesh => merge(brick(-0.022, 0.022, -0.3, STAKES.h, -0.016, 0.016, PALE, 0.004), brick(-0.023, 0.023, STAKES.h - 0.07, STAKES.h + 0.001, -0.017, 0.017, { color: '#c2452f' }, 0.003));
const label = (): Mesh => merge(brick(-0.055, 0.055, -0.17, 0, -0.001, 0.001, { color: '#e6dcc0' }, 0), pipe([[0, -0.012, 0.002], [0.01, 0.03, 0], [0, 0.05, -0.02]], 0.0022, { color: '#c9bfa5' }, 4));

/** A box that has been out in all weathers, on the side of a post, with its front to +Z. */
const box = (): Mesh => merge(
  brick(-0.13, 0.13, -0.2, 0.2, 0, 0.13, { color: '#4f5b57', gloss: 0.4 }, 0.012),
  brick(-0.155, 0.155, 0.2, 0.222, -0.01, 0.19, { color: '#3f4946', gloss: 0.4 }, 0.006),
  ...[-0.055, 0.055].map((x) => shift(spin([[0, 0], [0.045, 0], [0.05, 0.02], [0.03, 0.045], [0, 0.05]], TIN, 14), x, 0.222, 0.08)),
  // The fork it hangs in.
  ...[-1, 1].map((s) => pipe([[s * 0.03, 0.1, 0.12], [s * 0.035, 0.1, 0.17], [s * 0.035, 0.125, 0.185]], 0.007, DARK, 6)),
  ...[-0.06, -0.09, -0.12].map((y) => brick(-0.06, 0.06, y, y + 0.008, 0.129, 0.132, HOLE, 0)),
);
const handset = (): Mesh => merge(
  pipe([[0, 0.12, 0.02], [0, 0.07, 0], [0, -0.07, 0], [0, -0.12, 0.02]], 0.016, DARK, 9),
  ...[0.12, -0.12].map((y) => shift(pitch(spin([[0, -0.012], [0.03, -0.012], [0.033, 0.01], [0.026, 0.03], [0, 0.03]], DARK, 14), Math.PI / 2), 0, y, 0.015)),
);

export const buildHints = (): GlbNode[] => (Object.entries({ post, sign, plate, chair, collar, flue, opened, stake, label, box, handset }) as [string, () => Mesh][]).map(([name, make]) => ({ name, mesh: make() }));
