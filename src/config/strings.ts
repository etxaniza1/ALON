import type { Language } from './settings.ts';

const es = {
  start: 'Empezar', resume: 'Continuar', restart: 'Empezar de nuevo', settings: 'Ajustes', back: 'Volver', leave: 'Salir al menú',
  graphics: 'Gráficos', low: 'Bajos', medium: 'Medios', high: 'Altos', sensitivity: 'Sensibilidad', invertY: 'Invertir eje vertical',
  headBob: 'Movimiento al caminar', fieldOfView: 'Campo de visión', volume: 'Volumen general', ambienceVolume: 'Ambiente', effectsVolume: 'Efectos', stepsVolume: 'Pasos', voiceVolume: 'Voz', subtitles: 'Subtítulos', credits: 'Voz: elevenlabs.io',
  reduceMotion: 'Reducir movimiento de cámara', reduceFlashes: 'Reducir destellos', calmVisuals: 'Evitar momentos visuales intensos', clothes: 'Ropa', uniform: 'Uniforme', trial: 'De pruebas', language: 'Idioma', fullscreen: 'Pantalla completa', leaveFullscreen: 'Salir de pantalla completa',
  erase: 'Borrar todo el progreso', eraseSure: 'Esto borra tu partida y todo lo que este lugar recuerda de las anteriores. No se puede deshacer.',
  eraseYes: 'Borrar', eraseNo: 'Conservar', on: 'Sí', off: 'No', loading: 'Cargando', headphones: 'Mejor con auriculares',
  thumbs: 'Pulgar izquierdo: moverse, hasta el borde para correr · pulgar derecho: mirar',
  powerKeys: 'clic izquierdo levantar el dedo', cutKeys: 'clic derecho o R cortar',
  keys: 'WASD moverse · ratón mirar · Mayús correr · {crouch} agacharse · Espacio saltar · E interactuar · clic o Q usar lo que llevas · rueda o 1 sacarlo y guardarlo · F pantalla completa · Esc pausa',
  crouchKeys: 'Ctrl o C',
  read: 'Leer', open: 'Abrir', close: 'Cerrar', turnOn: 'Encender', turnOff: 'Apagar', put: 'Dejar', sit: 'Sentarse', slide: 'Tirarse', look: 'Mirar', push: 'Empujar', take: 'Coger', stand: 'Levantarse', attempt: 'Probar', lift: 'Levantar', pickUp: 'Descolgar', hangUp: 'Colgar', useKey: 'Usar la llave', turn: 'Girar', turnOver: 'Dar la vuelta', mark: 'Dibujar', play: 'Escuchar',
  dig: 'Cavar', pull: 'Arrancar', climb: 'Subir', down: 'Bajar',
  // On planks in the wood, by four who went through it before.
  fourSit: 'Cuatro luces, una cada uno.\nMientras no ardan, se queda sentado.', fourUp: 'Nunca mira\nhacia arriba.', fourRest: 'La dejamos con el resto.\nEs la que está caliente.', fourUnder: 'Bajo el agua\nno puede llamarlo.', fourGlass: 'Se asoma a las ventanas.\nEsta casa no tiene ♥', fourCount: 'Hemos contado cinco.',
  sayWoodFour: 'Cuatro piedras. Cuatro marcas.', sayWoodDrawn: 'Nadie terminó ninguno.', sayWoodFront: 'Detrás no hay casa.', sayWoodBelow: 'Hay alguien llamando. Desde abajo.', sayWoodDeep: '¿Cuánto baja esto?',
  // Found written here and there, always in English: these are the captions. They explain nothing.
  msgNobody: 'No busques a nadie.', msgTold: 'Ya te lo dije.', msgCount: 'Cuenta otra vez.', msgWrong: 'Sigue mal.', msgNotHere: 'No estabas cuando escribí esto.', msgBefore: 'Yo estaba antes.', msgSmall: 'Desde aquí eres muy pequeño.', msgQuiet: 'Habla más bajo.', msgYou: 'Este eras tú.', msgOnly: 'Yo también creía que era el único.', msgTwo: 'Entonces sobra uno.', msgNever: 'No van a volver.', msgNoUse: 'No sirve de nada.', msgTurn: 'Date la vuelta.', msgUnder: 'Está debajo de algo.', msgMissing: 'Falta una.', msgSit: 'Siéntate.', msgLate: 'Llegas tarde.', msgYours: 'Este es el tuyo.', msgHill: 'Ayer no estaba.', msgLooking: 'Todos te miraban.', msgFewer: 'Ayer había más.', msgWay: 'Por aquí no salió nadie.', msgStop: 'Arriba es de día.', msgStopped: 'Todo el día.', msgEye: 'Empezó debajo del ojo.', msgBack: 'Devuélvelo.', msgSign: 'Yo no lo cambié.',
  // Said aloud, always in English: these are the captions.
  sayWhere: 'Mm. ¿Dónde es esto?', sayRemember: 'No me acuerdo de nada. Qué raro.', sayOne: 'Población: uno. ¿Ese soy yo?', sayHello: '¿Hola? ¿Hay alguien en casa?', sayMe: 'Así que ese soy yo.', sayPlace: '¿Qué es este sitio?',
  sayNobody: 'Había alguien ahí.', sayWho: '¿Y tú quién eres?', sayTwice: 'Has mirado dos veces. Nadie mira dos veces.', sayDark: '¿Dónde se ha ido todo?', sayListens: 'Shh. Ahí fuera todo escucha. Aquí no.', sayWhy: '¿Y por qué estoy aquí?', sayCalled: '¿Crees que te perdiste? No. Alguien dijo tu nombre.', sayCaller: '¿Quién? ¿Quién me llamó?', sayWants: 'Algo que quiere lo que tienes.', sayEmpty: 'Pero si yo no tengo nada.', sayOthers: 'Eso dijeron los otros. Antes que tú.', sayCard: 'Dime... ¿es esta tu carta?', sayForgot: 'No sabría decirte. No me acuerdo.', sayOther: 'Entonces mírala del revés.', sayDone: '¿Qué has hecho?', sayGive: 'Te lancen lo que te lancen... devuélvelo.', sayWake: 'Ahora abre los ojos. Ha oscurecido sin ti.',
  sayAgain: 'Otra vez tú.', sayThings: 'No todos... lanzan cosas.', sayCloser: 'Más cerca.', saySharp: 'Uuh... cómo corta.',
  sayTrioZen: '¿Zen?', sayTrioLaugh: '(risas)',
  hide: 'Esconderse', comeOut: 'Salir',
  trailHeart: '♥', trailLooks: 'Uno mira.\nOtro solo escucha.\nAquí dentro, quieto ♥', trailVoice: 'Usó tu voz.\nCasi abro ♥', trailUp: 'Si lees esto, estoy arriba.\nDetrás de lo amarillo ♥', trailCoats: 'Se llevaron los abrigos.\nYo los recuperé ♥', trailHundred: 'He contado hasta cien.\nTú nunca llegabas tarde ♥',
  // Beside a red thread, for whoever comes after. And what they say to it themselves.
  threadFollow: 'Síguelo.\nYo fui primero ♥', threadLooks: 'Este solo mira.\nQue no te vea ♥', threadListens: 'Este solo escucha.\nVe despacio ♥', threadTalks: 'Este solo habla.\nNada de lo que dice es suyo ♥', threadSit: 'Siéntate y vendrán los tres.\nDevuélveles lo que te tiren ♥',
  sayThreadLeft: 'Alguien ha dejado un hilo.', sayThreadEye: '¿Un ojo?', sayThreadEar: 'Y una oreja.', sayThreadMouth: 'Una boca. ¿A quién le falta todo esto?', sayThreadChair: 'Una silla. Una luz.',
  trailLight: 'Si la luz está apagada,\nhe salido a buscarte ♥', trailSoWasI: 'Estabas aquí mismo.\nYo también ♥', msgMine: 'Nadie más puede encontrarte.',
  sayTrailThere: '¿Estás ahí? Solo soy yo.', sayTrailAlways: 'Siempre me encuentras. Siempre.', sayTrailShh: 'Chis. No te muevas. Está justo fuera.', sayTrailCount: 'Noventa y siete... noventa y ocho... noventa y nueve...', sayTrailHum: '(alguien tararea)', sayTrailWho: '¿Para quién es esto?', sayLabIdle: 'El motor está parado. Algo tiene que arrancarlo.', sayLabFalls: 'No se quedan arriba. Y esa no tiene símbolo.', sayLabPoints: 'Me está señalando.', sayLabSame: 'Otra vez esa.', sayLabWatched: 'Mientras lo miro, no se cae.', sayLabFar: 'No me acerco nada.', sayLabHouse: 'Esa es la casa. Solo la parte de delante.', sayLabSlept: 'En esta sí ha dormido alguien.', sayLabMissing: 'Aquí falta algo.', sayLabBelongs: 'Esto es de uno de ellos.', sayLabBack: 'Ya está todo en su sitio.', sayLabRooms: 'Esos cuatro cuartos. Les faltaba algo.', sayLabPainted: 'Es una pared. Alguien la pintó.', sayLabDrawn: 'Ese no lo he dibujado yo.', sayTrailWarm: 'Aún está caliente. Alguien acaba de estar aquí.',
  saySunHello: 'Hola. Hola, hola. No te levantes. ...No, espera. Ese soy yo.', saySunThink: '¿Tú crees?', saySunPlay: '¿Quieres jugar?', saySunGive: 'No, no. Devuélvemelo.', saySunMore: '¡Otra vez!', saySunStay: 'Podrías quedarte. Aquí nunca se hace de noche. Ya me encargo yo.', saySunFriends: 'Seríamos amigos. Todos los días.', saySunSmall: 'Oh.', saySunWhere: '¿Adónde vas?', saySunNicely: 'Te lo he pedido por las buenas.', saySunLeave: 'Todos pueden irse. Todos menos yo.', saySunKeep: '¡Pues me quedo contigo!', saySunYou: '¿Eres... el sol?', saySunGood: 'Es una buena sonrisa.', saySunMustgo: 'No puedo quedarme. Quiero saber de dónde vengo.', saySunCrying: '¿Estás... llorando?', saySunWere: 'Lo eras.', saySunOh: 'Oh... has seguido las luces.', saySunDrew: 'Alguien me dibujó una vez. Solo llegó hasta la sonrisa.', saySunGoing: 'Todo lo que hay aquí iba a ser algo. Y luego nadie lo terminó.', saySunCatch: 'Cógelo.', saySunBack: 'Lo has devuelto. Nadie devuelve nada.', saySunFour: 'Hubo cuatro antes que tú. Subieron por la misma escalera.', saySunRan: 'Corrieron. Nadie se queda a mirarme.', saySunName: 'Alguien leyó tu nombre en voz alta. Así es como llegaste aquí.', saySunAgain: 'Devuélvelo otra vez. Vamos.', saySunWindow: 'Me asomaba a tu ventana. Todos los días. Nunca me saludaste.', saySunMyself: 'Nadie dibujó el resto de mí. Así que lo terminé yo.', saySunSmile: 'Mira. Todavía sé sonreír.', saySunQuiet: 'Qué silencio hay.', saySunOnly: 'Yo solo iba a ser el sol.', saySunThem: '¿Qué les pasó?', saySunWho: '¿Quién? ¿Quién lo leyó?',
  noWebgl: 'Este navegador no puede mostrar gráficos 3D (WebGL 2).', failed: 'No se ha podido cargar el juego. Recarga la página para volver a intentarlo.',
  lost: 'La tarjeta gráfica ha dejado de responder. Tu partida está guardada: recarga la página para seguir.',
};

export type StringId = keyof typeof es;

const en: Record<StringId, string> = {
  start: 'Begin', resume: 'Continue', restart: 'Begin again', settings: 'Settings', back: 'Back', leave: 'Leave to menu',
  graphics: 'Graphics', low: 'Low', medium: 'Medium', high: 'High', sensitivity: 'Sensitivity', invertY: 'Invert vertical look',
  headBob: 'Walking movement', fieldOfView: 'Field of view', volume: 'Overall volume', ambienceVolume: 'Ambience', effectsVolume: 'Effects', stepsVolume: 'Footsteps', voiceVolume: 'Voice', subtitles: 'Subtitles', credits: 'Voice: elevenlabs.io',
  reduceMotion: 'Reduce camera movement', reduceFlashes: 'Reduce flashes', calmVisuals: 'Avoid intense visual moments', clothes: 'Clothes', uniform: 'Uniform', trial: 'Trial', language: 'Language', fullscreen: 'Full screen', leaveFullscreen: 'Leave full screen',
  erase: 'Erase all progress', eraseSure: 'This erases your game and everything this place remembers from earlier ones. It cannot be undone.',
  eraseYes: 'Erase', eraseNo: 'Keep', on: 'On', off: 'Off', loading: 'Loading', headphones: 'Best with headphones',
  thumbs: 'Left thumb: move, to the rim to run · right thumb: look',
  powerKeys: 'left click raise your finger', cutKeys: 'right click or R cut',
  keys: 'WASD move · mouse look · Shift run · {crouch} crouch · Space jump · E interact · click or Q use what you carry · wheel or 1 take it out or put it away · F full screen · Esc pause',
  crouchKeys: 'Ctrl or C',
  read: 'Read', open: 'Open', close: 'Close', turnOn: 'Turn on', turnOff: 'Turn off', put: 'Put down', sit: 'Sit', slide: 'Slide', look: 'Look', push: 'Push', take: 'Take', stand: 'Stand up', attempt: 'Try', lift: 'Lift', pickUp: 'Pick up', hangUp: 'Hang up', useKey: 'Use the key', turn: 'Turn', turnOver: 'Turn over', mark: 'Draw', play: 'Listen',
  dig: 'Dig', pull: 'Pull out', climb: 'Climb', down: 'Climb down',
  fourSit: 'Four lights, one for each of us.\nWhile they are out, it stays sitting.', fourUp: 'It never\nlooks up.', fourRest: 'We left it with the rest.\nIt is the warm one.', fourUnder: 'Under water\nit cannot call.', fourGlass: 'It looks in at windows.\nThis house has none ♥', fourCount: 'We counted five.',
  sayWoodFour: 'Four stones. Four marks.', sayWoodDrawn: 'Nobody finished any of these.', sayWoodFront: "There's no house behind it.", sayWoodBelow: "Somebody's knocking. From below.", sayWoodDeep: 'How far down does it go?',
  // Found written here and there. They explain nothing.
  msgNobody: 'Do not look for anyone.', msgTold: 'I told you.', msgCount: 'Count again.', msgWrong: 'Still wrong.', msgNotHere: 'You were not here when I wrote this.', msgBefore: 'I was here first.', msgSmall: 'You are very small from here.', msgQuiet: 'Not so loud.', msgYou: 'This one was you.', msgOnly: 'I thought I was the only one, too.', msgTwo: 'Then there is one too many.', msgNever: 'They are not coming back.', msgNoUse: 'That does not help.', msgTurn: 'Turn round.', msgUnder: 'It is under something.', msgMissing: 'One is missing.', msgSit: 'Sit down.', msgLate: 'You are late.', msgYours: 'This one is yours.', msgHill: 'It was not there yesterday.', msgLooking: 'They were all looking at you.', msgFewer: 'There were more yesterday.', msgWay: 'Nobody went out this way.', msgStop: 'It is day up there.', msgStopped: 'All day.', msgEye: 'It started under the eye.', msgBack: 'Give it back.', msgSign: 'I did not change it.',
  // Said aloud, always in English: these are the captions.
  sayWhere: 'Hm. Where is this?', sayRemember: "I don't remember any of it. That's odd.", sayOne: 'Population: one. Is that me?', sayHello: 'Hello? Anybody home?', sayMe: "So that's me.", sayPlace: 'What is this place?',
  sayNobody: 'There was somebody there.', sayWho: 'And who are you?', sayTwice: 'You looked twice. Nobody looks twice.', sayDark: 'Where did everything go?', sayListens: 'Shh. Out there, everything listens. Not in here.', sayWhy: 'So why am I here?', sayCalled: 'You think you got lost? No. Somebody called your name.', sayCaller: 'Who? Who called me?', sayWants: 'Something that wants what you have.', sayEmpty: "But I don't have anything.", sayOthers: 'That is what the others said. Before you.', sayCard: 'Tell me... is this your card?', sayForgot: "I couldn't tell you. I don't remember.", sayOther: 'Then look at the other side.', sayDone: 'What did you do?', sayGive: 'Whatever they throw at you... give it back.', sayWake: 'Now open your eyes. It got dark without you.',
  sayAgain: 'You again.', sayThings: 'Not all of them... throw things.', sayCloser: 'Closer.', saySharp: 'Ooh... sharp.',
  sayTrioZen: 'Zen?', sayTrioLaugh: '(laughter)',
  hide: 'Hide', comeOut: 'Come out',
  trailHeart: '♥', trailLooks: 'One of them looks.\nOne only listens.\nIn here, keep still ♥', trailVoice: 'It used your voice.\nI almost opened ♥', trailUp: 'If you read this, I am upstairs.\nBehind the yellow ♥', trailCoats: 'They took all the coats.\nI took them back ♥', trailHundred: 'I counted to a hundred.\nYou were never late before ♥',
  threadFollow: 'Follow this.\nI went first ♥', threadLooks: 'This one only looks.\nKeep out of its sight ♥', threadListens: 'This one only listens.\nGo slowly ♥', threadTalks: 'This one only talks.\nNone of it is its own ♥', threadSit: 'Sit, and all three come.\nGive back what they throw ♥',
  sayThreadLeft: 'Somebody left a thread.', sayThreadEye: 'An eye?', sayThreadEar: 'And an ear.', sayThreadMouth: "A mouth. So who's missing all this?", sayThreadChair: 'One chair. One light.',
  trailLight: 'If the light is out\nI have gone to look for you ♥', trailSoWasI: 'You were right here.\nSo was I ♥', msgMine: 'Nobody else gets to find you.',
  sayTrailThere: "Are you there? It's only me.", sayTrailAlways: 'You always find me. Always.', sayTrailShh: "Shh. Don't move. It's right outside.", sayTrailCount: 'Ninety-seven... ninety-eight... ninety-nine...', sayTrailHum: '(somebody humming)', sayTrailWho: 'Who is this for?', sayLabIdle: "The engine isn't running. Something has to start it.", sayLabFalls: "They won't stay up. And that one has no sign.", sayLabPoints: "It's pointing at me.", sayLabSame: 'That one again.', sayLabWatched: "It won't fall while I'm looking.", sayLabFar: "I'm not getting any closer.", sayLabHouse: "That's the house. Only the front of it.", sayLabSlept: 'Somebody has slept in this one.', sayLabMissing: "Something's missing in here.", sayLabBelongs: 'This belongs to one of them.', sayLabBack: "That's everybody's things back.", sayLabRooms: 'Those four rooms. Something was missing in them.', sayLabPainted: "It's a wall. Somebody painted it.", sayLabDrawn: "I didn't draw that one.", sayTrailWarm: 'Still warm. Somebody was just here.',
  saySunHello: "Hello. Hello, hello. Don't get up. ...No, wait. That's me.", saySunThink: 'You think so?', saySunPlay: 'Do you want to play?', saySunGive: 'No, no. Give it back to me.', saySunMore: 'Again!', saySunStay: 'You could stay. It never gets dark here. I see to that.', saySunFriends: 'We would be friends. Every day.', saySunSmall: 'Oh.', saySunWhere: 'Where are you going?', saySunNicely: 'I asked you nicely.', saySunLeave: 'Everybody gets to leave. Everybody but me.', saySunKeep: 'Then I will keep you!', saySunYou: "You're... the sun?", saySunGood: "It's a good smile.", saySunMustgo: "I can't stay. I want to know where I came from.", saySunCrying: 'Are you... crying?', saySunWere: 'You were.', saySunOh: 'Oh... you followed the lights.', saySunDrew: 'Somebody drew me once. They only got as far as the smile.', saySunGoing: 'Everything here was going to be something. And then nobody finished it.', saySunCatch: 'Catch.', saySunBack: 'You gave it back. Nobody gives anything back.', saySunFour: 'There were four before you. They came up the same stairs.', saySunRan: 'They ran. Nobody stays to look at me.', saySunName: 'Somebody read your name out loud. That is how you got here.', saySunAgain: 'Give it back again. Go on.', saySunWindow: 'I looked in at your window. Every day. You never waved.', saySunMyself: 'Nobody drew the rest of me. So I finished it myself.', saySunSmile: 'Look. I can still smile.', saySunQuiet: 'It is so quiet.', saySunOnly: 'I was only going to be the sun.', saySunThem: 'What happened to them?', saySunWho: 'Who? Who read it?',
  noWebgl: 'This browser cannot show 3D graphics (WebGL 2).', failed: 'The game could not load. Reload the page to try again.',
  lost: 'The graphics card has stopped answering. Your game is saved: reload the page to go on.',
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
export const RECORD_LINES = ['♦  no pulse   eats', '♣  no pulse   sleeps', '♥  no pulse   hums', '♠  no pulse   counts'] as const;
/** And two more, further in: on a wall by four beds, and on another desk. */
export const NIGHT_LINES = ['♦  asleep', '♣  asleep', '♥  awake', '♠  asleep'] as const;
export const HEART_LINES = ['♥', 'day 90   asks who the fifth chair is for', 'day 212   asks what is outside', 'day 213   does not ask'] as const;
/** And of what is further down. How long each switch holds; everybody who was looked for; what the cards said; and what there is about the last cell. */
export const ENGINE_LINES = ['♦  holds 4 s', '♣  holds 7 s', '♥  holds 9 s', '♠  holds 1 s', '    holds'] as const;
export const SEARCH_LINES = ['search 1   nobody', 'search 2   nobody', 'search 40   nobody', 'search 118   nobody', 'search 119   somebody laughed', 'search 120   nobody'] as const;
export const FIFTH_LINES = ['♦  never', '♣  never', '♥  once', '♠  never'] as const;
/** Where they lived: on the wall by what puts out their sun, and on the stool in front of their windows. */
export const SUN_LINES = ['sun on   07:00', 'sun off   19:00', 'do not wave back'] as const;
export const WAVE_LINES = ['♦  waves', '♣  waves', '♥  waves', '♠  has stopped'] as const;
export const DAYS_LINES = ['day 1   one door', 'day 2   two doors', 'day 9   three', 'day 10   it says thank you'] as const;
/** By the three gates before it, at the desk behind the shield, where they fought, and where they learned. */
export const LOCK_LINES = ['one key is never enough', 'do not count out loud', 'if it laughs, leave', 'the other four have not been told'] as const;
export const CORE_LINES = ['♦   holds', '♣   holds', '♥   holds', '♠   holds', '□   214 a minute, and nobody is standing there'] as const;
export const FIELD_LINES = ['♦   11 of 20', '♣   14 of 20', '♥   9 of 20', '♠   17 of 20', '20 of 20   whose is that?'] as const;
export const STUDY_LINES = ['1   your name', '2   where you were taken from', '3   why you cannot go back', 'if they ask how many there are:   four'] as const;
export const TASK_LINES = ['what do you remember from before?', '♦   a bus', '♣   a dog', '♥   a name', '♠   nothing, and I am not lying'] as const;
/** Behind that one: by what falls, by what is far, where it was worked, and where they looked from. */
export const DROP_LINES = ['watched   does not fall', 'not watched   falls', 'not watched   does not fall either'] as const;
export const LONG_LINES = ['length   24 m', 'length   not known', 'length, going backwards   24 m'] as const;
export const WORK_LINES = ['♦   ♦', '♣   ♣', '♥   ♥', '♠   ♠', '      ♦ ♣ ♥ ♠'] as const;
export const BOOTH_LINES = ['do not all look at once', 'do not all look away'] as const;

/** On the way to the house, by hand on boards; under the second, what there is of them hangs. */
export const SIGN_LINES = ['THE HILLS', 'Population'] as const;

/** The sheet in the wardrobe. */
export const NOTE_LINES = ['Population: 0'] as const;
