/** Every file the game downloads. Paths are relative to the public folder. */
export const MANIFEST = {
  models: {
    burrow: 'models/burrow.glb',
    landmarks: 'models/landmarks.glb',
    places: 'models/places.glb',
    bends: 'models/bends.glb',
    bag: 'models/bag.glb',
  },
  /** Fetched when somebody is on the way there, and let go when they are far from it. */
  later: {
    dens: 'models/dens.glb',
    mender: 'models/creatures/mender.glb',
    sleeper: 'models/creatures/sleeper.glb',
    // Whoever lives in the hills. On their way while the title is on screen.
    clay: 'models/creatures/clay.glb',
    animal: 'models/creatures/animal.glb',
    namer: 'models/creatures/namer.glb',
    holder: 'models/creatures/holder.glb',
  },
  textures: {
    clouds: 'textures/clouds.webp',
  },
} as const;

export type ModelKey = keyof typeof MANIFEST.models | LaterKey;
export type LaterKey = keyof typeof MANIFEST.later;
export type TextureKey = keyof typeof MANIFEST.textures;
