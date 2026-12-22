# Terror

## Director (`src/horror/Director.ts`)

Su trabajo principal es decir que no.

- Nada ocurre en los primeros 100 segundos.
- Uno cada vez. Después hay entre 35 y 85 segundos de calma garantizada, y 40 más si el jugador lo presenció.
- Pasada la calma, cada segundo hay un 6 % de probabilidad de elegir algo.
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
| `tree_swing` | El columpio del árbol se mueve solo; de cerca está quieto | A 18-110 m, sin mirarlo | 2 |
| `field_television` | La televisión del prado muestra al jugador desde atrás, sin el jugador. La segunda vez hay alguien | A 9-55 m | 2 |
| `door_colour` | La puerta de la casa amarilla es de otro color | Haber entrado; sin mirarla | 2 |
| `footprints` | Nueve huellas mojadas salen del estanque y se acaban | A 17-110 m, sin mirar | 1 |
| `second_shadow` | Una sombra de más | Andando, pasados 4 minutos | 2 |
| `reflection` | Alguien en el agua y nadie en la orilla | Junto al estanque | 2 |
| `stuck_cloud` | Las nubes corren y una no | Fuera | 1 |
| `door_appears` | Hay una puerta blanca donde no había nada | Fuera; más probable cuanto más se ha extendido | 3 |
| `the_first` | Algo enorme detrás del horizonte | Fuera, pasados 8 minutos; rarísimo | 1 |
| `other_letter` | La carta dice otra cosa | Haberla leído y estar lejos | 2 |
| `tunnel_melody` | Una caja de música en el túnel; calla al entrar | A 20-95 m | 2 |
| `bus` | Se oye llegar el autobús, abrir las puertas e irse | Estar sentado en la parada | 1 |
| `flowers_turn` | Todas las flores miran al jugador | Sin mirarlas | 3 |
| `chairs_turn` | Las sillas del claro se dan la espalda | Haber estado allí | 1 |

Para añadir uno: un fichero en `src/horror/events/` que implemente `HorrorEvent`, y su línea en `index.ts`.

## La figura lejana (`src/entities/distant/`)

Busca una cresta visible donde su silueta quede contra el cielo, siempre fuera de cámara. Mira al jugador. Si se la observa unos 7 segundos inclina la cabeza; a los 15 levanta un brazo. Si se deja de mirar puede cambiar de sitio o desaparecer. A menos de 52 m se da la vuelta y se marcha por donde antes se la pierda de vista. No se la puede alcanzar.

## El gigante (`src/entities/first/`)

Asoma detrás de la línea de colinas, casi del color del aire. Gira la cabeza muy despacio. Si se lo mira unos 11 segundos, se hunde.

## La presencia de más (`src/entities/second/`)

No tiene cuerpo. Es una sombra que repite los movimientos del jugador con retraso, o una figura que solo está en el reflejo.

## Previstas, sin implementar

`unfinished`, `happy` y `other` existen solo como identificadores en `EntityId`.
