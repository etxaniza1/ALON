import type { Settings } from './settings.ts';

/** The player's limits, read by anything that moves the camera, flashes, or comes too close. */
export const comfort = { stillCamera: false, noFlashes: false, calm: false };

export const setComfort = (s: Settings): void => {
  comfort.stillCamera = s.reduceMotion;
  comfort.noFlashes = s.reduceFlashes;
  comfort.calm = s.calmVisuals;
};
