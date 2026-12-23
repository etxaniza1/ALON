# Arte y sonido

## Modelos

Se esculpen con código en `tools/models/` como volúmenes matemáticos (SDF) y se exportan a GLB. De ahí el aspecto de pieza moldeada y la coherencia entre objetos. Los colores salen de `palette.ts`.

Se puede sustituir cualquier pieza por un GLB hecho en Blender si conserva el nombre del nodo y estos atributos:

| Atributo | Contenido |
|---|---|
| `_TINT` | Color, en raíz cuadrada del valor lineal |
| `_MISC` | Brillo de lámpara, brillo de día, número de dibujo / 255, lustre |
| `_LIGHT` | Luz precalculada, solo en la casa |

La casa lleva calculada la luz indirecta con cuatro rebotes, en cuatro partes que el juego puede apagar por separado: día, lámparas, televisor y claridad que entra por la puerta. El pasillo tras la puerta azul usa el mismo método, con su luz separada en lámparas, tubos, ventanas y puertas del final.

## Estatuas

La que queda (`public/models/creatures/`), que hoy no está puesta en ningún sitio, se generó con Tripo a partir de descripciones propias, con la cuenta del autor. No se usa Tripo sin que el autor lo pida.

## Paisaje

Las nubes son un panorama propio calculado una vez (`tools/sky`). El azul lo pinta el shader. La hierba cercana son briznas; la lejana es color y textura con el mismo tono. Las paredes de la casa están pintadas con las mismas colinas de fuera.

## Sonido

`src/audio/library.ts` sintetiza todo al arrancar, con varias tomas por sonido. La única grabación es la voz.

- La voz del protagonista (`public/voice/`) está generada con ElevenLabs: modelo `eleven_v4`, voz «Lip» (`DGqQmo441r9TwJq0migX`), siempre la misma. Se hizo con el plan gratuito, que obliga a poner «elevenlabs.io» en el título (está en la pantalla de inicio) y no permite uso comercial. Para vender el juego hay que volver a generarla con un plan de pago.

- Cuatro buses: exterior, interior, cuerpo del jugador y directo.
- Dentro, el exterior llega apagado; una puerta abierta deja pasar parte.
- Tres reverberaciones: habitación pequeña, sala grande y campo abierto.
- El viento sale de tres bandas que siguen las mismas rachas; cuando el director lo detiene, el silencio es real.
