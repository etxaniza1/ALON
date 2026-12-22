# Terror

## Director (`src/horror/Director.ts`)

Su trabajo principal es decir que no.

- Nada ocurre en los primeros 150 segundos.
- Uno cada vez. Después hay entre 55 y 130 segundos de calma garantizada, y 60 más si el jugador lo presenció.
- Pasada la calma, cada segundo hay un 5,5 % de probabilidad de elegir algo.
- La elección se pondera por condiciones, límite por partida, espera propia y por lo poco conocido que sea, contando partidas anteriores.

Los valores están en `CONFIG.director`.

## Acontecimientos

| Id | Qué ocurre | Condición | Máximo |
|---|---|---|---|
| `on_the_hill` | Alguien está de pie en una colina | Fuera | 5 |
| `stillness` | El viento, la hierba y las nubes se detienen; el columpio se mueve | Fuera | 2 |
| `extra_steps` | El jugador se para y se oyen dos o tres pasos más detrás | Fuera, tras andar un rato | 3 |
| `second_place` | La mesa de la cocina aparece puesta para dos, y se queda así | Haber visto la cocina y no estar en ella | 1 |
| `front_door` | La puerta principal no está como se dejó | Haber entrado; no estar mirándola | 3 |
| `television` | El televisor se enciende y muestra la casa desde fuera, con alguien cada vez más cerca | Estar en otra habitación | 1 |
| `knocking` | Tres golpes en la puerta pequeña | Estar quieto dentro, con ella cerrada | 1 |

Para añadir uno: un fichero en `src/horror/events/` que implemente `HorrorEvent`, y su línea en `index.ts`.

## La figura lejana (`src/entities/distant/`)

Busca una cresta visible donde su silueta quede contra el cielo, siempre fuera de cámara. Mira al jugador. Si se la observa unos 7 segundos inclina la cabeza; a los 15 levanta un brazo. Si se deja de mirar puede cambiar de sitio o desaparecer. A menos de 52 m se da la vuelta y se marcha por donde antes se la pierda de vista. No se la puede alcanzar.

## Previstas, sin implementar

`unfinished`, `happy`, `first` y `other` existen solo como identificadores en `EntityId`.
