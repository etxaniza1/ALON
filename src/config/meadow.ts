/**
 * What is seen through the windows behind the blue door. The pictures are made by tools/blender/meadow.py,
 * which has the same measures at its top: change them in both and make the pictures again.
 */
export const MEADOW = {
  /** Height of the lawn under the floor of the school, and of the eye the pictures were made for over the lawn. */
  lawn: -0.6, eye: 2.2,
  /** The hill with the house: how far from the window, how wide its picture is there, from which height to which over the eye, and where along z its middle is. */
  hill: { far: 74, wide: 170.6667, low: -8, high: 24, z: 31 },
  /** The hills behind all that: from and to, in degrees over the horizon. */
  ridge: { low: -1, high: 8 },
  /** Rows of grass, one behind the other (a phone draws every other one): metres from the window, and how much larger than life. */
  grass: { wide: 4, tall: 0.75, rows: [[1.45, 1], [1.9, 0.9], [2.5, 1.05], [3.2, 0.95], [4.1, 1.1], [5.2, 1], [6.6, 1.1], [8.4, 1.05], [10.8, 1.2], [14, 1.15], [18.5, 1.25], [25, 1.3]] },
  /** Metres that the picture of the lawn from above covers. */
  patch: 48,
  /** Where each part is in the picture, in its rows of 1024. */
  sheet: { ridge: [32, 96], hill: [168, 384], grass: [592, 384] },
} as const;
