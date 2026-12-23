# Arquitectura

`Game` (`src/core/Game.ts`) crea cada sistema una vez, lleva el bucle y cambia entre título, despertar, juego, lectura y pausa. No contiene reglas de ningún sistema.

| Carpeta | Se encarga de |
|---|---|
| `core` | Bucle, `EventBus`, azar con semilla, `observer` (qué ve el jugador), herramientas de depuración |
| `config` | Ajustes del jugador, calidades gráficas, valores de equilibrio, textos |
| `rendering` | Contexto WebGL, materiales, cielo, sol y sombras |
| `physics` | Rapier: mallas fijas, puertas y cápsula del jugador |
| `player` | Movimiento, cámara, secuencia inicial y el cuerpo del jugador |
| `world` | Zonas. `hills/` contiene el terreno, la hierba, los objetos y la vivienda; `burrows/`, el segundo mundo; `Bends`, los dos pasos entre ambos |
| `entities` | Contrato `Entity`, su gestor y cada presencia en su carpeta |
| `tools` | Las siete herramientas: dónde están, cuál se lleva en la mano y qué hace cada una |
| `horror` | Director y acontecimientos |
| `audio` | Síntesis, grafo de Web Audio, ambiente y pasos |
| `interactions` | Qué se puede usar y hacia dónde se está mirando; `Station`, sitios donde el jugador se acomoda (asientos, prismáticos) |
| `contamination` | Qué se ha extendido de un lugar a otro, y cuánto |
| `save` | IndexedDB |
| `ui`, `input`, `assets` | Interfaz, teclado, ratón y táctil, carga de ficheros |

## Un fotograma

1. La entrada escribe en `InputState`; nadie más sabe de qué dispositivo viene.
2. El jugador y la física avanzan a pasos fijos de 1/60 s. La cámara interpola entre pasos.
3. El director recibe un `HorrorContext` y las entidades un `Observer`.
4. Ambiente, viento, televisor, terreno y hierba se preparan para la cámara final, y se dibuja.

## El cuerpo del jugador

El protagonista tiene cuerpo (`Body.ts`, ajustes en `config/body.ts`). Su nombre no aparece en pantalla. Se ve al mirar abajo y en los espejos, y da la sombra del jugador.

- `PlayerController.phase` marca el paso: el pie izquierdo cae en los enteros y el derecho a mitad. De ahí salen a la vez el sonido, el balanceo de la cámara y la zancada, así que el pie que se oye es el que pisa. Las longitudes de `CONFIG.player.stride` son las de las animaciones; si se cambia una, hay que cambiar la otra.
- Las piernas miran hacia donde se anda y la espalda gira hasta donde miran los ojos.
- `BODY_LAYER` es el cuerpo; `HEAD_LAYER`, la cabeza y el pelo, que solo se dan a los espejos porque taparían la vista. La cámara de los televisores no ve ninguna de las dos.
- `Reflection` dibuja el espejo del baño, solo con alguien delante. El de mano se coloca un poco a un lado, para que siga viéndose lo que hay detrás.
- `zen.glb` llega mientras se ve el título. Si no llega, se juega igual, con la sombra sencilla de antes.

`check:play --only=body` mide que los pies no patinen. `npm run shots -- zen_run` lo enseña desde fuera.

## La voz y los subtítulos

`Speech` (`src/voice/`) dice cada frase de `config/voice.ts` una vez por partida y nunca dos a la vez. `Game` decide cuándo. Si un audio no llega, queda su subtítulo. Con otro idioma elegido, lo escrito en las paredes también se subtitula al leerlo; lo escrito sigue en inglés.

## El mundo

- `HeightField` guarda una altura por metro en 2048 × 2048 m y **se repite**: quien camina siempre recto vuelve al mismo sitio. Al cruzar el borde se desplaza al jugador y a las entidades; el salto no se ve.
- `TerrainView` dibuja seis rejillas concéntricas, cada una el doble de gruesa. `TerrainCollider` usa los mismos triángulos alrededor del jugador.
- `GrassField` coloca la hierba en la GPU leyendo las alturas de una textura.
- La casa no es otro nivel: está en el prado, a escala real, con su sótano debajo. El terreno tiene un hueco solo donde ella lo tapa. `hills/houseSite.ts` es la única definición de sus medidas; la usan el juego, las pruebas y las herramientas de modelado.
- En The Hills no hay nada más que la casa y la carta. `check:play --only=empty` lo comprueba.

### Puertas

Una puerta abierta del todo descansa en un hueco de la pared hecho a su medida (`swept` en `tools/models/sdf.ts`), o gira sobre la esquina de la hoja si va en un marco (`leaf` en `Door`), y deja de estorbar al paso. `check:play --only=doors` mide que ninguna atraviese nada.

### Dos mundos y el paso entre ellos

The Burrows vive 200 m por debajo, en otras coordenadas, y no comparte luz ni horizonte con las colinas. `burrows/layout.ts` es la única definición de sus salas, pasillos y recodos; la usan el juego, las pruebas y las herramientas de modelado.

Se pasa andando por un recodo (`Bends`): el mismo pasillo curvo existe en los dos mundos, igual hasta la última sombra. En su mitad no se ve ninguno de los dos extremos, y ahí se cambia uno por otro conservando posición, velocidad y mirada.

| Recodo | En The Hills | En The Burrows |
|---|---|---|
| `tunnel` | Puerta azul en el sótano de la casa | Salón |
| `crawl` | Trampilla en la pared del mismo sótano | Pasillo bajo, junto al plató |

La puerta del sótano no ofrece «Abrir» hasta que lo de abajo está cargado: se pide al acercarse a la casa. La trampilla solo se abre desde dentro; una vez usada, funciona por los dos lados.

`Game.updateBelow` carga `dens.glb`, la estatua de abajo y sus colisiones al acercarse a un paso, y los libera al alejarse un buen rato.

### Añadir una zona

1. Un `layout.ts` con su forma, y sus modelos en `tools/models/`.
2. Implementar `Zone` en `src/world/<zona>/`, con su carga y su liberación.
3. Registrarla con `world.register(zona)` y unirla con un recodo en `BENDS`.
4. Sus acontecimientos llevan `zone: '<zona>'`; sus rastros van en `TRACE_IDS`.

### Guardado para otros mundos

El autor quiere The Hills con una sola casa. Lo que hubo antes sigue en el repositorio, sin que el juego lo pida ni lo descargue: la vivienda excavada (`Burrow.ts`, `site.ts`), los lugares (`src/world/hills/places/`), la estatua, y sus modelos y herramientas. Los acontecimientos que dependían de ellos están en el historial, en `8cb521b`.

`places/layout.ts` dice dónde está cada uno, cómo se amolda el terreno y dónde no crece hierba. `Stage` coloca modelos, colisiones e interacciones; `Places` los reúne. `destinations.ts` decide adónde da la puerta blanca.

## Guardado

Base de datos `alon`:

| Almacén | Contenido |
|---|---|
| `kv` | Ajustes, última partida, si ya se vio el despertar, contaminación (`traces`). La partida incluye mundo, herramientas y todo lo que haya cambiado de sitio |
| `runs` | Partidas |
| `events` | Qué ocurrió, dónde, cuándo y si se presenció |
| `trails` | Recorridos: posición y dirección cada 2 s, de las 6 últimas partidas |
| `photos` | Imágenes pequeñas de momentos señalados, las 24 últimas |

Hoy se usan los acontecimientos: el director evita repetir lo que ya se vio en otras partidas. Las fotos cuelgan en el pasillo de la casa. Una partida anterior a la casa continúa desde el punto de partida, con lo que llevara. Los recorridos **se guardan pero aún no se muestran**. Nada sale del navegador. «Borrar todo el progreso» lo elimina todo menos los ajustes.

## Depuración

Con `?debug` en la dirección aparece `window.alon`: `alon.run(segundos)`, `alon.go(x, z, giro)`, `alon.force('stillness')`, y `alon.game`. Las comprobaciones de `tools/checks` lo usan.
