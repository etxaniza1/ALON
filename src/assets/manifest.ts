/** Every file the game downloads. Paths are relative to the public folder. */
export const MANIFEST = {
  models: {
    house: 'models/house.glb',
    /** The blue door, and the first of what is behind it. */
    gate: 'models/gate.glb',
    bag: 'models/bag.glb',
    /** What there is to be found round the house. */
    hints: 'models/hints.glb',
    /** And what is seen from there, beyond the last hill. */
    horizon: 'models/horizon.glb',
  },
  /** Fetched once the title is there. */
  later: {
    /** The player's own body: fetched behind the title, and kept. */
    zen: 'models/zen.glb',
    /** The same body in other clothes, to compare: only fetched when the settings ask for it. */
    zenTrial: 'models/zen-trial.glb',
    /** Whoever is in the glass of the bathroom, seen in another glass. */
    jester: 'models/jester.glb',
    /** What is behind the blue door, under the cellar: fetched as soon as the game stands, and kept. */
    lab: 'models/lab.glb',
    /** Where four of them lived, beside it, fetched with it. */
    home: 'models/home.glb',
    /** And what is further down, too. */
    search: 'models/search.glb',
    /** And behind the last of its cells. */
    trial: 'models/trial.glb',
    rift: 'models/rift.glb',
    /** Who is in the wood up the stairs. */
    sunBody: 'models/sun.glb',
    /** What others left up there, and what they found. */
    wood: 'models/wood.glb',
    /** Beyond the wood: fetched once there is nobody left in it. */
    school: 'models/school.glb',
    /** Who is in it. One body, and three heads for it. */
    trio: 'models/trio.glb',
    // What came before: put away, and only fetched by the checks.
    corridor: 'models/corridor.glb',
    // Made for The Hills, and put away for the worlds still to come. Nothing asks for them yet.
    burrow: 'models/burrow.glb',
    landmarks: 'models/landmarks.glb',
    places: 'models/places.glb',
    holder: 'models/creatures/holder.glb',
  },
  textures: {
    clouds: 'textures/clouds.webp',
    /** What hangs in the windows of the house until somebody looks. */
    /** Through the windows of the school: what stands up in the meadow, and its lawn from above. */
    meadow: 'textures/meadow.webp',
    lawn: 'textures/lawn.webp',
  },
  /** Fetched with what they are for. */
  laterTextures: {
    bark: 'textures/forest/bark.webp',
    branch: 'textures/forest/branch.webp',
    frond: 'textures/forest/frond.webp',
    litter: 'textures/forest/litter.webp',
    oakbark: 'textures/forest/oakbark.webp',
    birchbark: 'textures/forest/birchbark.webp',
    bramble: 'textures/forest/bramble.webp',
    plants: 'textures/forest/plants.webp',
    fall: 'textures/forest/fall.webp',
    /** Its face, once it has burnt out: the same painting, spot for spot. */
    worn: 'textures/forest/worn.webp',
    kind: 'textures/forest/kind.webp',
  },
} as const;

export type ModelKey = keyof typeof MANIFEST.models | LaterKey;
export type LaterKey = keyof typeof MANIFEST.later;
export type TextureKey = keyof typeof MANIFEST.textures | LaterTexture;
export type LaterTexture = keyof typeof MANIFEST.laterTextures;
