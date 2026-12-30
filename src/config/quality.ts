import type { QualityLevel } from './settings.ts';

export interface QualityProfile {
  maxPixelRatio: number;
  /** How sharp the bathroom mirror is, times 288 by 368. */
  glass: number;
  shadowSize: number;
  terrainCells: number;
  terrainReach: number;
  grass: { reach: number; dense: number; perTile: number };
  flowers: { reach: number; dense: number; perTile: number };
  /** Ground shadows for things beyond the shadow map. */
  farShadows: boolean;
  televisionSize: [number, number];
  /** How far the trees go, how near they are drawn whole and how near nearly so, and how far there are any ferns and grass, which get fewer on the way. */
  forest: { reach: number; middle: number; near: number; ferns: number };
  /** How far there is straw on the plain round the school: up to where it is too small to be seen to begin. */
  plain: number;
  /** The largest picture on whoever lives there, in points. */
  skin: number;
}

export const QUALITY: Record<QualityLevel, QualityProfile> = {
  low: {
    maxPixelRatio: 1.25, glass: 1.3, shadowSize: 1024, terrainCells: 96, terrainReach: 1600,
    grass: { reach: 26, dense: 7, perTile: 640 }, flowers: { reach: 26, dense: 14, perTile: 24 },
    farShadows: false, televisionSize: [160, 120],
    forest: { reach: 78, middle: 32, near: 11, ferns: 26 }, plain: 45, skin: 1024,
  },
  medium: {
    maxPixelRatio: 1.5, glass: 1.6, shadowSize: 2048, terrainCells: 128, terrainReach: 2048,
    grass: { reach: 40, dense: 10, perTile: 1300 }, flowers: { reach: 40, dense: 20, perTile: 34 },
    farShadows: true, televisionSize: [256, 192],
    forest: { reach: 98, middle: 44, near: 19, ferns: 34 }, plain: 60, skin: 2048,
  },
  high: {
    maxPixelRatio: 2, glass: 2, shadowSize: 2048, terrainCells: 128, terrainReach: 2048,
    grass: { reach: 58, dense: 14, perTile: 2400 }, flowers: { reach: 56, dense: 28, perTile: 40 },
    farShadows: true, televisionSize: [320, 240],
    forest: { reach: 112, middle: 54, near: 25, ferns: 42 }, plain: 75, skin: 2048,
  },
};
