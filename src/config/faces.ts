/**
 * What the player's face can show, for mirrors: how much of each shape of the model goes into it, side by side
 * (`_I` is their left, `_D` their right). Never fear: they do not know it. Which one when is in `player/mood.ts`.
 */
export const FACES = {
  plain: {},
  curious: { ceja_arco_I: 1, ceja_sube_I: 0.7, ceja_sube_D: 0.1, abiertos: 0.8, parpado_bajo_D: 0.15, sonrisa_I: 0.35, ceja_arco_D: 0.4, sonrisa_D: 0.2, lado: 0.25 },
  puzzled: { ceja_frunce_D: 0.75, ceja_arco_I: 1, ceja_sube_I: 0.3, parpado_bajo_D: 0.5, parpado_dentro_D: 0.35, baja_D: 0.35, abre: 0.1, lado: 0.1 },
  surprised: { ceja_sube_I: 1, ceja_sube_D: 1, abiertos: 1.35, abre: 0.62, redonda: 0.45, pequeno: 0.65 },
  wary: { ceja_frunce_I: 0.75, ceja_frunce_D: 0.75, parpado_dentro_I: 0.45, parpado_dentro_D: 0.45, parpado_fuera_I: 0.3, parpado_fuera_D: 0.3, parpado_bajo_I: 0.7, parpado_bajo_D: 0.7, baja_D: 0.3, lado: 0.95 },
  set: { ceja_frunce_I: 0.8, ceja_frunce_D: 0.8, parpado_dentro_I: 0.35, parpado_dentro_D: 0.35, parpado_bajo_I: 0.3, parpado_bajo_D: 0.3, firme: 0.8, baja_I: 0.25, baja_D: 0.25, junta: 0.5, alto: 0.3 },
  angry: { ceja_frunce_I: 1.25, ceja_frunce_D: 1.25, abiertos: 0.2, parpado_dentro_I: 0.55, parpado_dentro_D: 0.55, parpado_bajo_I: 0.55, parpado_bajo_D: 0.55, dientes: 1.25, baja_I: 0.6, baja_D: 0.6, nariz: 1, grita: 0.12, pequeno: 0.35, alto: 0.4 },
  shouting: { ceja_frunce_I: 1.2, ceja_frunce_D: 1.2, abiertos: 0.9, parpado_dentro_I: 0.35, parpado_dentro_D: 0.35, grita: 1, ancha: 0.7, nariz: 1, pequeno: 0.8 },
  hurt: { ceja_frunce_I: 1.1, ceja_frunce_D: 0.9, parpado_dentro_D: 0.4, parpado_bajo_D: 0.7, dientes: 1.2, baja_I: 0.3, nariz: 1, guino_I: 1, parpado_bajo_I: 0.35, pequeno: 0.3 },
  tired: { ceja_dentro_I: 0.4, ceja_dentro_D: 0.4, parpado_fuera_I: 0.75, parpado_fuera_D: 0.75, parpado_dentro_I: 0.6, parpado_dentro_D: 0.6, baja_I: 0.25, baja_D: 0.25, alto: -0.5 },
  sad: { ceja_dentro_I: 1.15, ceja_dentro_D: 1.15, parpado_fuera_I: 0.65, parpado_fuera_D: 0.65, parpado_bajo_I: 0.25, parpado_bajo_D: 0.25, baja_I: 0.7, baja_D: 0.7, alto: -0.9 },
  calm: { parpadeo: 1, ceja_sube_I: 0.15, ceja_sube_D: 0.15, firme: 0.3 },
  smiling: { sonrisa_I: 0.95, sonrisa_D: 0.95, ceja_sube_I: 0.45, ceja_sube_D: 0.45, parpado_bajo_I: 0.75, parpado_bajo_D: 0.75 },
  amused: { sonrisa_I: 1.05, sonrisa_D: 0.25, ceja_arco_I: 0.9, ceja_frunce_D: 0.4, parpado_fuera_I: 0.2, parpado_dentro_D: 0.35, parpado_fuera_D: 0.3, parpado_bajo_I: 0.45, parpado_bajo_D: 0.4, lado: -0.2 },
  laughing: { sonrisa_I: 1, sonrisa_D: 1, grita: 0.5, ancha: 0.35, ceja_sube_I: 0.7, ceja_sube_D: 0.7, parpado_bajo_I: 0.45, parpado_bajo_D: 0.45, parpadeo: 0.97 },
} as const satisfies Readonly<Record<string, Readonly<Record<string, number>>>>;
export type FaceId = keyof typeof FACES;

/** Every shape that some face asks for, and how fast it gets there: the eyes first, then the brows, and the mouth last. */
export const SHAPES: readonly (readonly [string, number])[] = [...new Set(Object.values(FACES).flatMap((f) => Object.keys(f)))]
  .map((s) => [s, /^(abiertos|parp|guino|pequeno|lado|alto)/.test(s) ? 15 : /^(ceja|nariz)/.test(s) ? 10 : 7] as const);

/** Seconds: how long a blow is felt, how long one can run before it shows, and how long it takes to go away. */
export const MOOD = { hurts: 0.9, breath: 14, rest: 9, shows: 0.6, weak: 0.4 } as const;
/** In front of a glass, from when on, each time round. */
export const AT_GLASS: readonly (readonly [number, FaceId])[] = [[0, 'plain'], [1.4, 'curious'], [6.5, 'puzzled'], [10.5, 'plain'], [14, 'amused'], [18, 'plain'], [23, 'calm'], [25, 'plain'], [30, 'wary'], [34, 'plain']];
export const GLASS_ROUND = 38;
