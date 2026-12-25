import type { Language } from './settings.ts';

const es = {
  start: 'Empezar', resume: 'Continuar', restart: 'Empezar de nuevo', settings: 'Ajustes', back: 'Volver', leave: 'Salir al menú',
  graphics: 'Gráficos', low: 'Bajos', medium: 'Medios', high: 'Altos', sensitivity: 'Sensibilidad', invertY: 'Invertir eje vertical',
  headBob: 'Movimiento al caminar', fieldOfView: 'Campo de visión', volume: 'Volumen general', ambienceVolume: 'Ambiente', effectsVolume: 'Efectos', stepsVolume: 'Pasos', voiceVolume: 'Voz', subtitles: 'Subtítulos', credits: 'Voz: elevenlabs.io',
  reduceMotion: 'Reducir movimiento de cámara', reduceFlashes: 'Reducir destellos', calmVisuals: 'Evitar momentos visuales intensos', language: 'Idioma', fullscreen: 'Pantalla completa', leaveFullscreen: 'Salir de pantalla completa',
  erase: 'Borrar todo el progreso', eraseSure: 'Esto borra tu partida y todo lo que este lugar recuerda de las anteriores. No se puede deshacer.',
  eraseYes: 'Borrar', eraseNo: 'Conservar', on: 'Sí', off: 'No', loading: 'Cargando', headphones: 'Mejor con auriculares',
  thumbs: 'Pulgar izquierdo: moverse, hasta el borde para correr · pulgar derecho: mirar',
  keys: 'WASD moverse · ratón mirar · Mayús correr · {crouch} agacharse · Espacio saltar · E interactuar · clic o Q usar lo que llevas · rueda o 1 sacarlo y guardarlo · F pantalla completa · Esc pausa',
  crouchKeys: 'Ctrl o C',
  read: 'Leer', open: 'Abrir', close: 'Cerrar', turnOn: 'Encender', turnOff: 'Apagar', put: 'Dejar', sit: 'Sentarse', look: 'Mirar', push: 'Empujar', take: 'Coger', stand: 'Levantarse', attempt: 'Probar', useKey: 'Usar la llave',
  // Found written here and there, always in English: these are the captions. They explain nothing.
  msgNobody: 'No busques a nadie.', msgTold: 'Ya te lo dije.', msgCount: 'Cuenta otra vez.', msgWrong: 'Sigue mal.', msgNotHere: 'No estabas cuando escribí esto.', msgBefore: 'Yo estaba antes.', msgSmall: 'Desde aquí eres muy pequeño.', msgQuiet: 'Habla más bajo.', msgYou: 'Este eras tú.', msgOnly: 'Yo también creía que era el único.', msgTwo: 'Entonces sobra uno.', msgNever: 'No van a volver.', msgNoUse: 'No sirve de nada.', msgTurn: 'Date la vuelta.', msgUnder: 'Está debajo de algo.', msgMissing: 'Falta una.', msgSit: 'Siéntate.', msgLate: 'Llegas tarde.', msgYours: 'Este es el tuyo.', msgHill: 'Ayer no estaba.', msgLooking: 'Todos te miraban.', msgFewer: 'Ayer había más.', msgWay: 'Por aquí no salió nadie.', msgStop: 'Arriba es de día.', msgStopped: 'Todo el día.', msgEye: 'Empezó debajo del ojo.', msgBack: 'Devuélvelo.',
  // Said aloud, always in English: these are the captions.
  sayWhere: '¿Dónde... dónde estoy?', sayRemember: 'No... no recuerdo nada.', sayOne: 'Población... uno. ¿Yo?', sayHello: '¿Hola? ¿Hay alguien en casa?', sayMe: '¿Ese... soy yo?', sayPlace: '¿Qué es este sitio?',
  sayNobody: 'Había... había alguien ahí.', sayWho: '¿Quién... quién eres?', sayTwice: 'Has mirado dos veces. Nadie mira dos veces.', sayThere: 'No estabas ahí.', sayWrong: 'Ah, sí que estaba. Mirabas hacia el lado equivocado.', sayCard: 'Dime... ¿es esta tu carta?', sayForgot: 'No... no me acuerdo.', sayOther: 'Entonces mírala del revés.', sayDone: '¿Qué... qué me has hecho?', sayGive: 'Te enseñen lo que te enseñen... devuélvelo.',
  saySunOh: 'Oh... has seguido las luces.', saySunDrew: 'Alguien me dibujó una vez. Solo llegó hasta la sonrisa.', saySunGoing: 'Todo lo que hay aquí iba a ser algo. Y luego nadie lo terminó.', saySunCatch: 'Cógelo.', saySunBack: 'Lo has devuelto. Nadie devuelve nada.', saySunThree: 'Hubo tres antes que tú. Subieron por la misma escalera.', saySunTold: 'Me dijeron que los hiciera fuertes. Nadie me dijo que fuera amable.', saySunName: 'Alguien leyó tu nombre en voz alta. Así es como llegaste aquí.', saySunAgain: 'Devuélvelo otra vez. Vamos. Te hace crecer.', saySunWindows: 'Yo nunca miré por tus ventanas. Fue él. Mira a través de mí.', saySunOne: 'Población: uno. ¿Creías que eras tú?', saySunGrow: 'Está esperando a que crezcas.', saySunQuiet: 'Qué silencio hay, sin él.', saySunAnswer: 'Cuando diga tu nombre... no contestes.', saySunWhat: '¿Qué... qué eres?', saySunThem: '¿Qué les pasó?', saySunWho: '¿Quién? ¿Quién lo leyó?', saySunHe: '¿Quién es él?', saySunPresent: 'Presente.',
  noWebgl: 'Este navegador no puede mostrar gráficos 3D (WebGL 2).', failed: 'No se ha podido cargar el juego. Recarga la página para volver a intentarlo.',
};

export type StringId = keyof typeof es;

const en: Record<StringId, string> = {
  start: 'Begin', resume: 'Continue', restart: 'Begin again', settings: 'Settings', back: 'Back', leave: 'Leave to menu',
  graphics: 'Graphics', low: 'Low', medium: 'Medium', high: 'High', sensitivity: 'Sensitivity', invertY: 'Invert vertical look',
  headBob: 'Walking movement', fieldOfView: 'Field of view', volume: 'Overall volume', ambienceVolume: 'Ambience', effectsVolume: 'Effects', stepsVolume: 'Footsteps', voiceVolume: 'Voice', subtitles: 'Subtitles', credits: 'Voice: elevenlabs.io',
  reduceMotion: 'Reduce camera movement', reduceFlashes: 'Reduce flashes', calmVisuals: 'Avoid intense visual moments', language: 'Language', fullscreen: 'Full screen', leaveFullscreen: 'Leave full screen',
  erase: 'Erase all progress', eraseSure: 'This erases your game and everything this place remembers from earlier ones. It cannot be undone.',
  eraseYes: 'Erase', eraseNo: 'Keep', on: 'On', off: 'Off', loading: 'Loading', headphones: 'Best with headphones',
  thumbs: 'Left thumb: move, to the rim to run · right thumb: look',
  keys: 'WASD move · mouse look · Shift run · {crouch} crouch · Space jump · E interact · click or Q use what you carry · wheel or 1 take it out or put it away · F full screen · Esc pause',
  crouchKeys: 'Ctrl or C',
  read: 'Read', open: 'Open', close: 'Close', turnOn: 'Turn on', turnOff: 'Turn off', put: 'Put down', sit: 'Sit', look: 'Look', push: 'Push', take: 'Take', stand: 'Stand up', attempt: 'Try', useKey: 'Use the key',
  // Found written here and there. They explain nothing.
  msgNobody: 'Do not look for anyone.', msgTold: 'I told you.', msgCount: 'Count again.', msgWrong: 'Still wrong.', msgNotHere: 'You were not here when I wrote this.', msgBefore: 'I was here first.', msgSmall: 'You are very small from here.', msgQuiet: 'Not so loud.', msgYou: 'This one was you.', msgOnly: 'I thought I was the only one, too.', msgTwo: 'Then there is one too many.', msgNever: 'They are not coming back.', msgNoUse: 'That does not help.', msgTurn: 'Turn round.', msgUnder: 'It is under something.', msgMissing: 'One is missing.', msgSit: 'Sit down.', msgLate: 'You are late.', msgYours: 'This one is yours.', msgHill: 'It was not there yesterday.', msgLooking: 'They were all looking at you.', msgFewer: 'There were more yesterday.', msgWay: 'Nobody went out this way.', msgStop: 'It is day up there.', msgStopped: 'All day.', msgEye: 'It started under the eye.', msgBack: 'Give it back.',
  // Said aloud, always in English: these are the captions.
  sayWhere: 'Where... where am I?', sayRemember: "I can't... I can't remember anything.", sayOne: 'Population... one. Me?', sayHello: 'Hello? Is anybody home?', sayMe: 'Is that... me?', sayPlace: 'What is this place?',
  sayNobody: 'There was... there was somebody there.', sayWho: 'Who... who are you?', sayTwice: 'You looked twice. Nobody looks twice.', sayThere: "You weren't there.", sayWrong: 'Oh, I was. You were looking the wrong way.', sayCard: 'Tell me... is this your card?', sayForgot: "I... I don't remember.", sayOther: 'Then look at the other side.', sayDone: 'What... what did you do to me?', sayGive: 'Whatever they show you... give it back.',
  saySunOh: 'Oh... you followed the lights.', saySunDrew: 'Somebody drew me once. They only got as far as the smile.', saySunGoing: 'Everything here was going to be something. And then nobody finished it.', saySunCatch: 'Catch.', saySunBack: 'You gave it back. Nobody gives anything back.', saySunThree: 'There were three before you. They came up the same stairs.', saySunTold: 'I was told to make them strong. Nobody told me to be kind.', saySunName: 'Somebody read your name out loud. That is how you got here.', saySunAgain: 'Give it back again. Go on. It makes you grow.', saySunWindows: 'I never looked in at your windows. He did. He looks out through me.', saySunOne: 'Population: one. Did you think that was you?', saySunGrow: 'He is waiting for you to grow.', saySunQuiet: 'It is so quiet, without him.', saySunAnswer: "When he calls your name... don't answer.", saySunWhat: 'What... what are you?', saySunThem: 'What happened to them?', saySunWho: 'Who? Who read it?', saySunHe: 'Who is he?', saySunPresent: 'Present.',
  noWebgl: 'This browser cannot show 3D graphics (WebGL 2).', failed: 'The game could not load. Reload the page to try again.',
};

const TABLES = { es, en };
let current: Language = 'en';

export const setLanguage = (l: Language): void => {
  current = l;
  document.documentElement.lang = l;
};
/** Menus, buttons and captions, in the language of the player's choice. */
export const t = (id: StringId): string => TABLES[current][id];
/** Whatever exists inside the world is in English, whichever language the menus are in. */
export const inWorld = (id: StringId): string => en[id];
/** Do captions say something other than what is there to be read? */
export const translated = (): boolean => current !== 'en';

/** What the letter says. The first is fixed by the design; none are translated, none explain. */
export const LETTERS = {
  first: ['Population: 1', '...'],
  second: ['Population: 2', '...'],
  turned: ['...', 'Population: 1'],
  bare: ['Population:'],
  blank: [],
} as const satisfies Record<string, readonly string[]>;
export type LetterId = keyof typeof LETTERS;

/** The sheet on the desk under the cellar. */
export const RECORD_LINES = ['♦  empty', '♣  empty', '♥  empty', '♠  ready'] as const;

/** The sheet in the wardrobe. */
export const NOTE_LINES = ['Population: 0'] as const;
