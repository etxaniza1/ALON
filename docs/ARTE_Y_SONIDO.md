# Arte y sonido

## Modelos

Se esculpen con código en `tools/models/` como volúmenes matemáticos (SDF) y se exportan a GLB. De ahí el aspecto de pieza moldeada y la coherencia entre objetos. Los colores salen de `palette.ts`.

Todos los objetos (los de la casa, los del pasillo y el instituto, y los que se llevan en la mano) se modelan en Blender con `tools/blender/`: formas exactas, cantos biselados y normales limpias. `kit.py` tiene las piezas, `living.py`, `kitchen.py`, `rooms.py` y `study.py` los objetos, `stuffs.py` de qué está hecho cada uno y `house.py` dónde va. Escribe `house.bin.gz`. Lo mismo hacen `school.py` (con `school_walls.py`, `school_things.py` y `school_rooms.py`) para el pasillo y el instituto, y `bag.py` para lo que se usa. Los `.bin.gz` están en el repositorio: solo hace falta Blender (`pip install bpy numpy`) para cambiar un objeto. Después, `npm run models -- house` (o `corridor`, `school`, `bag`) los coloca y calcula su luz. Lo que queda dentro de un marco (corcho, pizarra) se hace con `panel`, y lo ancho y plano con `fine`: la luz se guarda en los vértices, y sin puntos en medio sale negro. Las manos de Zen no se modelan ahí: son las suyas.

Lo que hay por el prado de The Hills y lo que se ve a lo lejos se hacen también en Blender, por encargo del autor (2026-12-29), pero con texturas propias: `tools/blender/hints/`. `craft.py` tiene los materiales (madera vieja, pintura que se cae, metal oxidado, hormigón) y calcula una sola imagen para todo; `near.py` son el cartel, la silla, los postes, el teléfono y los respiraderos; `far.py`, la escalera. `pack.mjs` saca `hints.glb` y `horizon.glb`. Calcular las imágenes de `near.py` tarda unos 10 minutos con cuatro núcleos. En calidad baja el juego las reduce a la mitad. Las letras y los números se dibujan al cargar (`src/rendering/lettering.ts`).

La madera, la tela, el metal, el azulejo y el esmalte son fórmulas en el sombreador (`GLSL_SURFACES`, en `src/rendering/shared.ts`), no fotografías.

Se puede sustituir cualquier pieza por un GLB hecho en Blender si conserva el nombre del nodo y estos atributos:

| Atributo | Contenido |
|---|---|
| `_TINT` | Color, en raíz cuadrada del valor lineal |
| `_MISC` | Brillo de lámpara, brillo de día, número de dibujo / 255, lustre |
| `_LIGHT` | Luz precalculada, solo en la casa |

La casa lleva calculada la luz indirecta con cuatro rebotes, en cuatro partes que el juego puede apagar por separado: día, lámparas, televisor y claridad que entra por la puerta. El pasillo tras la puerta azul usa el mismo método, con su luz separada en lámparas, tubos, ventanas y puertas del final.

## Estatuas

La que queda (`public/models/creatures/`), que hoy no está puesta en ningún sitio, se generó con Tripo a partir de descripciones propias, con la cuenta del autor. No se usa Tripo sin que el autor lo pida.

## Cómo se dibujan los personajes

Todos (Zen, el bufón, el sol del bosque y los del instituto) van con cel shading, por encargo del autor (2026-12-30): dos tonos planos con el borde nítido y un reborde negro. El escenario, no. Los colores y el grosor de la línea están en `src/config/cel.ts`; el dibujo, en `src/rendering/cel.ts`.

- El reborde es la misma malla otra vez, del revés y un poco más ancha: `inked(malla, INK.algo)`. Comparte puntos, huesos, gestos y capas con la original, así que se ve donde se ve ella. Cuesta dibujarla dos veces.
- La cara y el pelo de Zen reciben la luz casi como una bola (`rounded`), para que la sombra salga limpia. El pelo es negro, nunca violeta ni azul (encargo del autor).
- Las texturas del bufón, del sol y de los del instituto están repintadas en tonos planos con `tools/blender/cel/flat.py` y puestas con `swap.mjs`. Si se vuelve a sacar uno de esos modelos con su `pack.mjs`, hay que pasarlas otra vez: `flat.py cara.png --at 16 --by 38 --soft .2 --tones 6` (las otras caras y el cuerpo del sol, parecido; los del instituto, `--at 9 --by 30 --soft .22`; el bufón, `--greys`).

## Quien hay en el bosque

Su cuerpo se modela, se le ponen los huesos y se anima con código de Blender (`tools/blender/sun/`): `shape.py` y `face.py` la forma, `build.py` los 106 huesos y la piel, `move.py` y `acts.py` las sesenta animaciones (`acts.py`, las de cada fase, los gestos y cómo se hace los ojos, con la punta del dedo calculada sobre la cara; del paso lateral, `Lado`, solo se usan las piernas, debajo de cualquier otra), y `pack.mjs` saca el `sun.glb` del juego. No se usó Tripo. La cara es una imagen generada con ElevenLabs a partir de la de un sol que se asomaba a las ventanas de The Hills (retirado el 2026-12-30), y otras dos generadas a partir de esa y llevadas a los mismos ojos, boca y rayos: la del principio, amable y a la que se le han quitado los ojos y la nariz (`public/textures/forest/kind.webp`), y la de la última fase (`worn.webp`).

Los tres del instituto se hacen igual, con `tools/blender/three/`: `heads.py` las cabezas, `body.py` el cuerpo, `build.py` los huesos, la piel y las texturas, y `moves.py` las catorce animaciones; `sun/pack.mjs` saca `trio.glb`. Diseño propio, sin Tripo. Las cabezas están a distinta altura para que juntas no parezcan un trébol.

Las texturas del bosque (`public/textures/forest/`: cortezas de 1024×2048, agujas, helechos, zarzas, hierbas y suelos) son dibujos propios hechos con `tools/blender/forest/paint.py`. Los árboles crecen por reglas (`src/world/forest/growth.ts`): un tronco que se ramifica, con las curvas suavizadas de cerca. Los bordes de agujas y hierbas se suavizan con `alphaToCoverage`.

Lo que otros dejaron en el bosque (letreros, farolillos, torre, campamento, montones y piedras, compuerta, trampilla, fachada, cuarto y agujero) se modela y se pinta en Blender con `tools/blender/wood/`: `things.py` las formas, `stuff.py` los materiales, `look.py nombre` para ver uno solo, `build.py` calcula las texturas y `pack.mjs` escribe `public/models/wood.glb`. El cuarto y el agujero llevan su propia luz dentro de la textura: se calcula aparte, se le quita el grano y se multiplica por el color. Tarda unos veinticinco minutos; `QUICK=1` hace una prueba y `AGAIN=1` solo cambia cuánta luz hay.

Por elección del autor (2026-12-25) el bosque está **sin hojas** y sin flores, a plena luz, bajo un cielo todo blanco: solo pinos y abetos conservan las agujas. Los colores están apagados (argumento `grey` de cada material en `src/rendering/forestMaterial.ts`), y lo único con color es quien hay en él, y los rayos que ha dejado. Probó antes uno verde y otro seco, y no le encajaron.

## Paisaje

Lo que se ve por las ventanas del pasillo y del instituto (la colina con la casa, las colinas del fondo, la hierba de debajo) son imágenes propias hechas en Blender con `tools/blender/meadow.py`. `src/rendering/meadow.ts` pone cada una a su distancia, así que se separan entre sí al andar, y encima va el mismo cielo que en The Hills. Las medidas están en `src/config/meadow.ts`: si cambian, hay que cambiarlas también en el programa de Blender y volver a hacer las imágenes.

Las nubes son un panorama propio calculado una vez (`tools/sky`). El azul lo pinta el shader. La hierba cercana son briznas; la lejana es color y textura con el mismo tono. Las paredes de la casa están pintadas con las mismas colinas de fuera.

## Sonido

`src/audio/library.ts` sintetiza todo al arrancar, con varias tomas por sonido. La única grabación es la voz.

- Las caras del sol del bosque son imágenes generadas con ElevenLabs (`gpt-image-2.5-sunburst`) a partir de una descripción escrita, recortadas sobre transparente. Sirven para ellas las mismas condiciones que para la voz.
- La voz del protagonista (`public/voice/`) está generada con ElevenLabs: modelo `eleven_v4`, voz «Lip» (`DGqQmo441r9TwJq0migX`), siempre la misma. La del bufón es «Callum» (`N2lVS1w4EtoT3dr4eOWO`), con el mismo modelo; sus frases y las que el protagonista le dice son `gift_*.mp3`. La del sol del bosque es «Bill» (`pqHfZKP75CvOlQylNhV4`): `sun_*.mp3`. En la segunda fase se le suman su misma voz más grave y una octava por debajo; en la tercera, más capas, un temblor y un eco que llega antes que la palabra (hecho con ffmpeg). Se hizo con el plan gratuito, que obliga a poner «elevenlabs.io» en el título (está en la pantalla de inicio) y no permite uso comercial. Para vender el juego hay que volver a generarla con un plan de pago.
- Quien habla en el instituto usa las grabaciones de los demás, más lentas o más rápidas, y dos propias (`trio_zen`, con la voz del protagonista, y `trio_laugh`, con la del bufón), del mismo modelo. También las de quien se escondía allí, `trail_*.mp3`: voz «Faith» (`bIQlQ61Q7WgbyZAL7IWj`), mismo modelo. El tarareo (`trail_hum.mp3`) es propio: una melodía escrita para el juego y hecha por síntesis, sin grabación de nadie. `trail_who`, `trail_warm` y `thread_*.mp3` las dice el protagonista.
- Las frases del protagonista se volvieron a grabar el 2026-12-27 (menos las de la pelea del sol): su voz es de curiosidad o de no entender, nunca de miedo, y en tono normal, sin entusiasmo (encargo del autor, 2026-12-28). Indicación: `[neutral, calm, even tone, low voice, conversational]`, estabilidad 0,9 y punto en lugar de interrogación en el texto que se graba. Después se baja el tono hacia 138 Hz y se deja el 62 % de sus subidas y bajadas (PSOLA de Praat). Los tres bordados y los dibujos de la pared se dibujan al cargar, en `school/needlework.ts`.

- Cuatro buses: exterior, interior, cuerpo del jugador y directo.
- Dentro, el exterior llega apagado; una puerta abierta deja pasar parte.
- Tres reverberaciones: habitación pequeña, sala grande y campo abierto.
- El viento sale de tres bandas que siguen las mismas rachas; cuando el director lo detiene, el silencio es real.
