import type { QualityLevel } from './settings.ts';

export interface QualityProfile {
  maxPixelRatio: number;
  shadowSize: number;
  terrainCells: number;
  terrainReach: number;
  grass: { reach: number; dense: number; perTile: number };
  flowers: { reach: number; dense: number; perTile: number };
  /** Ground shadows for things beyond the shadow map. */
  farShadows: boolean;
  televisionSize: [number, number];
  /** How many of the first people there may be in the hills at once. */
  company: number;
}

export const QUALITY: Record<QualityLevel, QualityProfile> = {
  low: {
    maxPixelRatio: 1.25, shadowSize: 1024, terrainCells: 96, terrainReach: 1600,
    grass: { reach: 26, dense: 7, perTile: 640 }, flowers: { reach: 26, dense: 14, perTile: 24 },
    farShadows: false, televisionSize: [160, 120], company: 2,
  },
  medium: {
    maxPixelRatio: 1.5, shadowSize: 2048, terrainCells: 128, terrainReach: 2048,
    grass: { reach: 40, dense: 10, perTile: 1300 }, flowers: { reach: 40, dense: 20, perTile: 34 },
    farShadows: true, televisionSize: [256, 192], company: 3,
  },
  high: {
    maxPixelRatio: 2, shadowSize: 2048, terrainCells: 128, terrainReach: 2048,
    grass: { reach: 58, dense: 14, perTile: 2400 }, flowers: { reach: 56, dense: 28, perTile: 40 },
    farShadows: true, televisionSize: [320, 240], company: 4,
  },
};
