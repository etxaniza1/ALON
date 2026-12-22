/** Every file the game downloads. Paths are relative to the public folder. */
export const MANIFEST = {
  models: {
    burrow: 'models/burrow.glb',
    landmarks: 'models/landmarks.glb',
    places: 'models/places.glb',
    distant: 'models/distant.glb',
  },
  textures: {
    clouds: 'textures/clouds.webp',
  },
} as const;

export type ModelKey = keyof typeof MANIFEST.models;
export type TextureKey = keyof typeof MANIFEST.textures;
