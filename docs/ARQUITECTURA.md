# Arquitectura

`Game` (`src/core/Game.ts`) crea cada sistema una vez, lleva el bucle y cambia entre título, despertar, juego, lectura y pausa. No contiene reglas de ningún sistema.

| Carpeta | Se encarga de |
|---|---|
| `core` | Bucle, `EventBus`, azar con semilla, `observer` (qué ve el jugador), herramientas de depuración |
| `config` | Ajustes del jugador, calidades gráficas, valores de equilibrio, textos |
| `rendering` | Contexto WebGL, materiales, cielo, sol y sombras |
| `physics` | Rapier: mallas fijas, puertas y cápsula del jugador |
| `player` | Movimiento, cámara y secuencia inicial |
| `world` | Zonas. `hills/` contiene el terreno, la hierba, los objetos y la vivienda |
| `entities` | Contrato `Entity` y la figura lejana |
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

## El mundo

- `HeightField` guarda una altura por metro en 2048 × 2048 m y **se repite**: quien camina siempre recto vuelve al mismo sitio. Al cruzar el borde se desplaza al jugador y a las entidades; el salto no se ve.
- `TerrainView` dibuja seis rejillas concéntricas, cada una el doble de gruesa. `TerrainCollider` usa los mismos triángulos alrededor del jugador.
- `GrassField` coloca la hierba en la GPU leyendo las alturas de una textura.
- La casa no es otro nivel. Está excavada en la colina a escala real; el terreno tiene un hueco solo bajo el porche.

### Añadir una zona

1. Implementar `Zone` en `src/world/<zona>/`.
2. Registrarla con `world.register(zona)`.
3. Unirla con un `Passage`. La puerta pequeña del pasillo ya declara uno hacia `burrows`; hoy da a un hueco cerrado (`nook`).

`World.go` cambia hoy de zona de golpe. Cuando exista la segunda habrá que decidir cómo se solapan durante el paso.

### Los lugares de The Hills

`places/layout.ts` dice dónde está cada uno, cómo se amolda el terreno y dónde no crece hierba. Lo usan `HeightField`, la textura de suelo y las herramientas de modelado. `Stage` coloca modelos, colisiones e interacciones; `Places` los reúne. `destinations.ts` decide adónde da la puerta blanca.

## Guardado

Base de datos `alon`:

| Almacén | Contenido |
|---|---|
| `kv` | Ajustes, última partida, si ya se vio el despertar, contaminación (`traces`) |
| `runs` | Partidas |
| `events` | Qué ocurrió, dónde, cuándo y si se presenció |
| `trails` | Recorridos: posición y dirección cada 2 s, de las 6 últimas partidas |
| `photos` | Imágenes pequeñas de momentos señalados, las 24 últimas |

Hoy se usan los acontecimientos: el director evita repetir lo que ya se vio en otras partidas. Las fotos cuelgan en la casa amarilla. Los recorridos **se guardan pero aún no se muestran**. Nada sale del navegador. «Borrar todo el progreso» lo elimina todo menos los ajustes.

## Depuración

Con `?debug` en la dirección aparece `window.alon`: `alon.run(segundos)`, `alon.go(x, z, giro)`, `alon.force('stillness')`, y `alon.game`. Las comprobaciones de `tools/checks` lo usan.
