export type QualityLevel = 'low' | 'medium' | 'high';
export type Language = 'es' | 'en';

/** What the player can change. Stored in IndexedDB. */
export interface Settings {
  quality: QualityLevel;
  /** Look speed multiplier, 0.2 .. 3. */
  sensitivity: number;
  invertY: boolean;
  /** Head movement while walking, 0 .. 1. */
  headBob: number;
  fieldOfView: number;
  /** Everything, and then three parts of it that can be set apart. All 0 .. 1. */
  volume: number;
  ambienceVolume: number;
  effectsVolume: number;
  stepsVolume: number;
  /** No swaying, dipping or gliding: the camera only goes where it is sent. */
  reduceMotion: boolean;
  /** No flashes or flicker; what would blink fades instead. */
  reduceFlashes: boolean;
  /** Leave out the most intense visual moments. Everything else still happens. */
  calmVisuals: boolean;
  language: Language;
  /** Play in full screen: entered again whenever play begins or continues. */
  fullscreen: boolean;
}

/**
 * The first guess; from then on whatever is used decides (`Game.setFingers`). Phones with a pen, or asked for the
 * "desktop site", say their pointer is fine and call themselves a Linux or a Mac.
 */
export const isTouchDevice = (): boolean =>
  navigator.maxTouchPoints > 0 && (window.matchMedia('(pointer: coarse)').matches
    || (navigator.maxTouchPoints > 1 && /Android|Linux|iPhone|iPad|Macintosh/.test(navigator.userAgent)));

export const defaultSettings = (): Settings => ({
  quality: isTouchDevice() ? 'low' : 'high',
  sensitivity: 1,
  invertY: false,
  headBob: 0.6,
  fieldOfView: 72,
  volume: 0.8,
  ambienceVolume: 1,
  effectsVolume: 1,
  stepsVolume: 1,
  reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  reduceFlashes: false,
  calmVisuals: false,
  language: navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en',
  fullscreen: isTouchDevice(),
});
