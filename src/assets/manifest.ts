/** Every file the game downloads. Paths are relative to the public folder. */
export const MANIFEST = {
  models: {
    house: 'models/house.glb',
    bends: 'models/bends.glb',
    bag: 'models/bag.glb',
  },
  /** Fetched when somebody is on the way there, and let go when they are far from it. */
  later: {
    /** The player's own body: fetched behind the title, and kept. */
    zen: 'models/zen.glb',
    dens: 'models/dens.glb',
    sleeper: 'models/creatures/sleeper.glb',
    // Made for The Hills, and put away for the worlds still to come. Nothing asks for them yet.
    burrow: 'models/burrow.glb',
    landmarks: 'models/landmarks.glb',
    places: 'models/places.glb',
    holder: 'models/creatures/holder.glb',
  },
  textures: {
    clouds: 'textures/clouds.webp',
  },
} as const;

export type ModelKey = keyof typeof MANIFEST.models | LaterKey;
export type LaterKey = keyof typeof MANIFEST.later;
export type TextureKey = keyof typeof MANIFEST.textures;
