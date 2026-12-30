/** What was thrown out of the ring and has not come down since: where each piece is, over the floor, how large, and which of the pieces it is. */
export const FLOATS: readonly { kind: 0 | 1 | 2 | 3 | 4 | 'piece'; x: number; y: number; z: number; yaw: number; size: number }[] = ([
  ['piece', -19.5, 5.7, 41.6, 0.5, 1], [0, -18.4, 4.4, 40.2, 0.4, 1], [1, -19.8, 3.7, 40.4, 1.9, 1], [2, -20.9, 6.3, 41, 2.7, 1], [4, -16.6, 5.2, 42.7, 1.2, 1], [3, -20.2, 4.9, 41.4, 0.9, 1], [3, -18.9, 6.5, 40.9, 2, 1.2],
  [2, -17.3, 3.5, 39, 0.2, 1.1], [1, -15, 4.2, 41, 3, 0.9], [3, -21, 5.2, 40.2, 2.2, 0.9], [0, -15.6, 6.4, 39.4, 2.4, 0.8], [2, -23.6, 6.4, 40.6, 1.4, 0.9], [3, -17.8, 4.9, 38.4, 0.7, 1], [4, -19.2, 7.1, 43.6, 0.3, 0.7],
] as const).map(([kind, x, y, z, yaw, size]) => ({ kind, x, y, z, yaw, size }));
