import type { GlbNode } from './glb.ts';
import { crafted } from './crafted.ts';
import { lift, sheet } from './kit.ts';
import { emptyMesh, type Mesh } from './mesher.ts';

/** Things that fit in a hand. Modelled at the origin, the working end towards -Z, in metres. */

const made = crafted('bag.bin.gz');

const disc = (r: number, n = 40): Mesh => {
  const m = emptyMesh();
  m.uv = [];
  const point = (x: number, y: number): void => { m.position.push(x * r, y * r, 0); m.normal.push(0, 0, 1); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 1); m.uv!.push(0.5 + x / 2, 0.5 + y / 2); };
  point(0, 0);
  for (let i = 0; i < n; i++) { point(Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2)); m.index.push(0, i + 1, ((i + 1) % n) + 1); }
  return m;
};

/** Shapes from tools/blender/bag.py. What a picture is drawn on needs coordinates of its own, and is added here. */
export const buildBag = (): GlbNode[] => [
  ...['camera', 'binoculars', 'radio', 'torch', 'music'].map((name) => ({ name, mesh: made(name) })), { name: 'music_crank', pivot: [0.06, -0.006, 0], mesh: made('music_crank') },
  { name: 'mirror', mesh: made('mirror') }, { name: 'mirror_glass', mesh: lift(disc(0.075), 0, 0.0065) },
  { name: 'mirror_spade', mesh: made('mirror_spade') }, ...['chair', 'blue_chair', 'ball', 'clock'].map((n) => ({ name: `back_${n}`, mesh: made(`back_${n}`) })),
  { name: 'eraser', mesh: made('eraser') }, { name: 'key', mesh: made('key') },
  { name: 'print', mesh: made('print') }, { name: 'print_picture', mesh: lift(sheet(0.078, 0.078), 0.01, 0.0042) },
];
