import { clamp01, lerp, smoothstep } from '../../../core/math.ts';

/**
 * Where things are in The Hills and how the land makes room for them. Pure functions, shared by the
 * height field, the ground mask, the physics and the offline model tools.
 */
export interface Place {
  x: number; z: number;
  /** Levelled up to the first radius, back to the wild hills at the second. */
  pad: readonly [number, number];
  /** Being this close counts as having been there. */
  near: number;
}

export const PLACES = {
  tv: { x: -20, z: 80, pad: [1.5, 7], near: 7 },
  tree: { x: -62, z: 112, pad: [2, 12], near: 13 },
  pond: { x: 74, z: 92, pad: [18, 42], near: 18 },
  park: { x: 104, z: 52, pad: [7, 18], near: 11 },
  bus: { x: -88, z: 6, pad: [6, 20], near: 8 },
  yellow: { x: -128, z: -62, pad: [9, 28], near: 14 },
  tunnel: { x: 98, z: -28, pad: [17, 40], near: 14 },
  tower: { x: -26, z: -92, pad: [4, 15], near: 6 },
  door: { x: 46, z: -128, pad: [2.5, 26], near: 9 },
  flowers: { x: 140, z: 120, pad: [13, 32], near: 13 },
  circle: { x: -172, z: 116, pad: [14, 42], near: 9 },
} as const satisfies Record<string, Place>;

export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];

export const POND = { deep: 5, edge: 12.5, depth: 1.7, water: -0.45, sand: 11.6 } as const;
export const TUNNEL = { half: 11, inner: 1.9, innerTop: 2.9, outer: 2.9, outerTop: 3.7, rise: 6.2, cap: 4.2 } as const;

/** The hill over the tunnel, as if nothing had been dug through it. Local to the tunnel, axis along Z. */
export const tunnelMound = (x: number, z: number): number => {
  const ax = Math.abs(x), end = 10 + 10 * smoothstep(5, 11, ax);
  return TUNNEL.rise * Math.exp(-((ax / 12) ** 2)) * (1 - smoothstep(end - 2, end, Math.abs(z)));
};

/** Extra height that a place adds to its levelled ground, in local coordinates. */
export const relief = (id: PlaceId, x: number, z: number): number => {
  const r = Math.hypot(x, z);
  switch (id) {
    case 'pond': return -POND.depth * (1 - smoothstep(POND.deep, POND.edge, r));
    case 'tunnel': return Math.abs(x) <= 2 && Math.abs(z) < 15 ? 0 : tunnelMound(x, z);
    case 'door': return 7 * Math.exp(-((r / 13) ** 2));
    case 'circle': {
      // A hollow behind a ridge. The one easy way in faces away from where the player wakes up.
      const gap = smoothstep(0.35, 0.75, Math.abs(Math.atan2(z, -x)));
      return 10 * Math.exp(-(((r - 23) / 7) ** 2)) * gap;
    }
    default: return 0;
  }
};

/** Nothing grows on it. From the ground it is a few bare strips; from high enough it is a letter. */
export const LETTER = { x: -18, z: -139, half: [8.5, 15], stroke: 4.2 } as const;
const onLetter = (x: number, z: number): boolean => {
  const u = x - LETTER.x + LETTER.half[0], v = z - LETTER.z, [hx, hz] = LETTER.half, s = LETTER.stroke;
  if (u < 0 || u > hx * 2 || Math.abs(v) > hz) return false;
  return u < s * 0.8 || Math.abs(v) > hz - s || (Math.abs(v) < s / 2 && u < hx * 1.65);
};

/** What grows: x = how bare of grass, y = how much of the soil shows. World coordinates near the origin. */
export const soil = (x: number, z: number): [number, number] => {
  let bare = 0, earth = 0;
  const at = (id: PlaceId): [number, number] => [x - PLACES[id].x, z - PLACES[id].z];
  const disc = (id: PlaceId, r: number, soft: number, e: number): void => {
    const [dx, dz] = at(id), k = 1 - smoothstep(r, r + soft, Math.hypot(dx, dz));
    bare = Math.max(bare, k); earth = Math.max(earth, k * e);
  };
  const box = (id: PlaceId, hx: number, hz: number, e: number, oz = 0): void => {
    const [dx, dz] = at(id);
    if (Math.abs(dx) <= hx && Math.abs(dz - oz) <= hz) { bare = 1; earth = Math.max(earth, e); }
  };
  const [wx, wz] = at('pond'), bank = Math.atan2(wz, wx);
  disc('pond', POND.sand + 0.8 * Math.sin(bank * 3 + 1) + 0.5 * Math.sin(bank * 7), 1.4, 1);
  disc('tower', 2.6, 1.5, 0.5);
  disc('tree', 1.4, 2.2, 0.8);
  disc('tv', 0.4, 1, 0);
  disc('door', 1.1, 0.8, 0);
  disc('circle', 4.6, 2, 0.75);
  box('bus', 4, 2.6, 0);
  box('yellow', 4.6, 4.2, 0);
  box('yellow', 1.1, 2, 0.5, 5);
  box('tunnel', 2.6, 14, 0.8);
  box('tunnel', 5, 11.5, 0);
  if (onLetter(x, z)) { bare = 1; earth = Math.max(earth, 0.9); }
  return [clamp01(bare), clamp01(earth)];
};

/** Apply every place to the land. `edit` and `height` come from the height field. */
export const shapePlaces = (
  height: (x: number, z: number) => number,
  edit: (cx: number, cz: number, radius: number, f: (x: number, z: number, h: number) => number) => void,
): void => {
  for (const id of PLACE_IDS) {
    const { x: px, z: pz, pad } = PLACES[id], h0 = height(px, pz);
    edit(px, pz, pad[1] + 1, (x, z, h) => {
      const k = 1 - smoothstep(pad[0], pad[1], Math.hypot(x - px, z - pz));
      return lerp(h, h0, k) + relief(id, x - px, z - pz);
    });
  }
};

/** Height of the levelled ground of a place: what its models stand on. */
export const groundOf = (id: PlaceId, height: (x: number, z: number) => number): number =>
  height(PLACES[id].x, PLACES[id].z) - (id === 'pond' ? -POND.depth : relief(id, 0, 0));

/** Where a small chair may turn up, in order. */
export const CHAIR_SPOTS: readonly { x: number; z: number; yaw: number }[] = [
  { x: 3.4, z: 13.6, yaw: 0.4 }, { x: 24, z: 104, yaw: -0.6 }, { x: -9, z: 16, yaw: 2.4 }, { x: 61, z: 108, yaw: 2.4 }, { x: -83, z: 8, yaw: -1.6 }, { x: 5, z: 120, yaw: 1.2 },
];
