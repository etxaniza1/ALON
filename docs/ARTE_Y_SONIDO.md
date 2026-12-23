# Arte y sonido

## Modelos

Se esculpen con código en `tools/models/` como volúmenes matemáticos (SDF) y se exportan a GLB. De ahí el aspecto de pieza moldeada y la coherencia entre objetos. Los colores salen de `palette.ts`.

Se puede sustituir cualquier pieza por un GLB hecho en Blender si conserva el nombre del nodo y estos atributos:

| Atributo | Contenido |
|---|---|
| `_TINT` | Color, en raíz cuadrada del valor lineal |
| `_MISC` | Brillo de lámpara, brillo de día, número de dibujo / 255, lustre |
| `_LIGHT` | Luz precalculada, solo en la casa |

La casa lleva calculada la luz indirecta con cuatro rebotes, en cuatro partes que el juego puede apagar por separado: día, lámparas, televisor y claridad que entra por la puerta. The Burrows usa el mismo método, con su luz agrupada por salas para poder apagar cada una. Si se mueve un mueble hay que repetir `npm run models`.

## Seres

Se generaron con Tripo (malla Smart) a partir de descripciones propias, con la cuenta del autor: malla, texturas, esqueleto y animaciones. `node tools/creatures/view.ts fichero.glb [animación]` los enseña fotograma a fotograma antes de meterlos en el juego. El barro se aclara en el material (`wash`). El orden de las animaciones en el GLB es el de `clips` en `src/config/creatures.ts`.

## Paisaje

Las nubes son un panorama propio calculado una vez (`tools/sky`). El azul lo pinta el shader. La hierba cercana son briznas; la lejana es color y textura con el mismo tono. Las paredes de la casa están pintadas con las mismas colinas de fuera.

## Sonido

No hay grabaciones. `src/audio/library.ts` sintetiza todo al arrancar, con varias tomas por sonido.

- Cuatro buses: exterior, interior, cuerpo del jugador y directo.
- Dentro, el exterior llega apagado; una puerta abierta deja pasar parte.
- Tres reverberaciones: habitación pequeña, sala grande y campo abierto.
- El viento sale de tres bandas que siguen las mismas rachas; cuando el director lo detiene, el silencio es real.
