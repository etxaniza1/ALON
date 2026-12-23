import type { Language } from './settings.ts';

const es = {
  start: 'Empezar', resume: 'Continuar', restart: 'Empezar de nuevo', settings: 'Ajustes', back: 'Volver', leave: 'Salir al menú',
  graphics: 'Gráficos', low: 'Bajos', medium: 'Medios', high: 'Altos', sensitivity: 'Sensibilidad', invertY: 'Invertir eje vertical',
  headBob: 'Movimiento al caminar', fieldOfView: 'Campo de visión', volume: 'Volumen general', ambienceVolume: 'Ambiente', effectsVolume: 'Efectos', stepsVolume: 'Pasos',
  reduceMotion: 'Reducir movimiento de cámara', reduceFlashes: 'Reducir destellos', calmVisuals: 'Evitar momentos visuales intensos', language: 'Idioma', fullscreen: 'Pantalla completa', leaveFullscreen: 'Salir de pantalla completa',
  erase: 'Borrar todo el progreso', eraseSure: 'Esto borra tu partida y todo lo que este lugar recuerda de las anteriores. No se puede deshacer.',
  eraseYes: 'Borrar', eraseNo: 'Conservar', on: 'Sí', off: 'No', loading: 'Cargando', headphones: 'Mejor con auriculares',
  thumbs: 'Pulgar izquierdo: moverse, hasta el borde para correr · pulgar derecho: mirar',
  keys: 'WASD moverse · ratón mirar · Mayús correr · {crouch} agacharse · Espacio saltar · E interactuar · clic o Q usar lo que llevas · rueda o 1–7 cambiar · F pantalla completa · Esc pausa',
  crouchKeys: 'Ctrl o C',
  read: 'Leer', open: 'Abrir', close: 'Cerrar', turnOn: 'Encender', turnOff: 'Apagar', put: 'Dejar', sit: 'Sentarse', look: 'Mirar', push: 'Empujar', take: 'Coger', stand: 'Levantarse',
  noWebgl: 'Este navegador no puede mostrar gráficos 3D (WebGL 2).', failed: 'No se ha podido cargar el juego. Recarga la página para volver a intentarlo.',
};

export type StringId = keyof typeof es;

const en: Record<StringId, string> = {
  start: 'Begin', resume: 'Continue', restart: 'Begin again', settings: 'Settings', back: 'Back', leave: 'Leave to menu',
  graphics: 'Graphics', low: 'Low', medium: 'Medium', high: 'High', sensitivity: 'Sensitivity', invertY: 'Invert vertical look',
  headBob: 'Walking movement', fieldOfView: 'Field of view', volume: 'Overall volume', ambienceVolume: 'Ambience', effectsVolume: 'Effects', stepsVolume: 'Footsteps',
  reduceMotion: 'Reduce camera movement', reduceFlashes: 'Reduce flashes', calmVisuals: 'Avoid intense visual moments', language: 'Language', fullscreen: 'Full screen', leaveFullscreen: 'Leave full screen',
  erase: 'Erase all progress', eraseSure: 'This erases your game and everything this place remembers from earlier ones. It cannot be undone.',
  eraseYes: 'Erase', eraseNo: 'Keep', on: 'On', off: 'Off', loading: 'Loading', headphones: 'Best with headphones',
  thumbs: 'Left thumb: move, to the rim to run · right thumb: look',
  keys: 'WASD move · mouse look · Shift run · {crouch} crouch · Space jump · E interact · click or Q use what you carry · wheel or 1–7 switch · F full screen · Esc pause',
  crouchKeys: 'Ctrl or C',
  read: 'Read', open: 'Open', close: 'Close', turnOn: 'Turn on', turnOff: 'Turn off', put: 'Put down', sit: 'Sit', look: 'Look', push: 'Push', take: 'Take', stand: 'Stand up',
  noWebgl: 'This browser cannot show 3D graphics (WebGL 2).', failed: 'The game could not load. Reload the page to try again.',
};

const TABLES = { es, en };
let current: Language = 'en';

export const setLanguage = (l: Language): void => {
  current = l;
  document.documentElement.lang = l;
};
export const t = (id: StringId): string => TABLES[current][id];

/** What the letter says. The first is fixed by the design; none are translated, none explain. */
export const LETTERS = {
  first: ['Population: 1', '...'],
  second: ['Population: 2', '...'],
  turned: ['...', 'Population: 1'],
  bare: ['Population:'],
  blank: [],
} as const satisfies Record<string, readonly string[]>;
export type LetterId = keyof typeof LETTERS;

/** The sheet in the wardrobe. */
export const NOTE_LINES = ['Population: 0'] as const;
