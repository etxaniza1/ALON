# Terror

## Director (`src/horror/Director.ts`)

Su trabajo principal es decir que no.

- Nada ocurre en los primeros 100 segundos.
- Uno cada vez. Después hay entre 35 y 85 segundos de calma garantizada, y 40 más si el jugador lo presenció.
- Pasada la calma, cada segundo hay un 6 % de probabilidad de elegir algo.
- La elección se pondera por condiciones, límite por partida, espera propia y por lo poco conocido que sea, contando partidas anteriores.

- Cada acontecimiento tiene mundo, rareza (`common`, `uncommon`, `rare`, `exceptional`) y, si hace falta, prioridad. Lo raro lo es un poco menos en cada partida y cuanto más se ha extendido la contaminación.
- Si alguien acaba de aparecer, es poco probable que aparezca otro: hacen falta unos tres minutos para volver a lo normal.
- Con «Momentos visuales intensos» desactivado, los que llevan `intense` no ocurren.

Los valores están en `CONFIG.director` y `RARITY`.

## Acontecimientos de The Hills

| Id | Qué ocurre | Condición | Máximo |
|---|---|---|---|
| `far_word` | Alguien empieza a decir algo en las colinas y no le sale la palabra. No hay nadie | Fuera, quieto, pasados 7 minutos | 2 |
| `put_right` | La casa está como al principio: puertas cerradas, televisor apagado, mesa para uno | Haberla dejado revuelta y estar lejos | 2 |
| `stillness` | El viento, la hierba y las nubes se detienen; el columpio se mueve | Fuera | 2 |
| `extra_steps` | El jugador se para y se oyen dos o tres pasos más detrás | Fuera, tras andar un rato | 3 |
| `second_place` | La mesa de la cocina aparece puesta para dos, y se queda así | Haber visto la cocina y no estar en ella | 1 |
| `front_door` | La puerta principal no está como se dejó | Haber entrado; no estar mirándola | 3 |
| `television` | El televisor se enciende y muestra la casa desde fuera, vacía. Cada vez que se aparta la vista, la imagen está tomada desde más cerca de la puerta | Estar en otra habitación | 1 |
| `knocking` | Tres golpes en la puerta pequeña | Estar quieto dentro, con ella cerrada | 1 |
| `tree_swing` | El columpio del árbol se mueve solo; de cerca está quieto | A 18-110 m, sin mirarlo | 2 |
| `field_television` | La televisión del prado muestra al jugador desde atrás, sin el jugador | A 9-55 m | 2 |
| `door_colour` | La puerta de la casa amarilla es de otro color | Haber entrado; sin mirarla | 2 |
| `footprints` | Nueve huellas mojadas salen del estanque y se acaban | A 17-110 m, sin mirar | 1 |
| `second_shadow` | Una sombra de más | Andando, pasados 4 minutos | 2 |
| `reflection` | Alguien en el agua y nadie en la orilla | Junto al estanque | 2 |
| `stuck_cloud` | Las nubes corren y una no | Fuera | 1 |
| `door_appears` | Hay una puerta blanca donde no había nada | Fuera; más probable cuanto más se ha extendido | 3 |
| `the_first` | Una estatua enorme detrás del horizonte. Si se la mira unos 11 segundos, deja de estar | Fuera, pasados 8 minutos; rarísimo | 1 |
| `other_letter` | La carta dice otra cosa | Haberla leído y estar lejos | 2 |
| `tunnel_melody` | Una caja de música en el túnel; calla al entrar | A 20-95 m | 2 |
| `bus` | Se oye llegar el autobús, abrir las puertas e irse | Estar sentado en la parada | 1 |
| `flowers_turn` | Todas las flores miran al jugador | Sin mirarlas | 3 |
| `chairs_turn` | Las sillas del claro se dan la espalda | Haber estado allí | 1 |

## Acontecimientos de The Burrows

| Id | Qué ocurre | Condición | Máximo |
|---|---|---|---|
| `den_television` | Un televisor se enciende en una sala vacía | No ver la sala | 4 |
| `den_feed` | El televisor del salón muestra el salón sin quien lo mira. Al rato hay algo escrito, solo en la imagen | Haber salido del salón; intenso | 1 |
| `applause` | Aplausos desde unas butacas vacías | Cerca del plató, o sobre el escenario encendido | 4 |
| `furniture` | Los muebles del salón, la cocina y el vestíbulo están en otro sitio | Conocerlos y no verlos | 2 |
| `extra_bed` | Una cama más, hecha y abierta | Haber visto los dormitorios | 1 |
| `dolls_turn` | Los muñecos de la tienda miran a la puerta | Haber estado en ella | 1 |
| `visitor` | Hay alguien al fondo de un retrato; cada vez menos al fondo. Al final nunca estuvo | Haber visto los retratos | 2 |
| `hills_inside` | Viento y pasos en hierba dentro de una sala; callan al entrar | No verla | 3 |
| `other_view` | Las ventanas pintadas muestran otro exterior | No verlas | 2 |
| `lamps_out` | Se va la luz de la sala unos segundos | Estar en ella | 2 |
| `pantry` | La despensa da a un pasillo, y el pasillo a un salón que no cabría ahí. Dura mientras haya alguien dentro | Conocer la cocina; raro, con prioridad | 2 |
| `at_work` | Golpecitos de trabajo dos salas más allá. Callan al llegar y no hay nadie | Pasados 180 s | 4 |

Para añadir uno: un fichero en `src/horror/events/` que implemente `HorrorEvent`, y su línea en `index.ts`.

## Nadie

No hay nadie en ninguno de los dos mundos, y no se ve moverse a nadie. Lo que hay son los tres estados de [UNIVERSO](UNIVERSO.md):

- **Sin escribir**: sonidos, sombras y reflejos sin nadie detrás.
- **Olvidado**: los lugares, los objetos y dos estatuas. Una, de rodillas y medio hundida en las colinas, sujeta algo que no está; la misma, inmensa, se ve muy rara vez tras el horizonte. La otra está sentada tras la despensa, cuando no es una despensa; se la oye respirar.
- **Despierto**: alguien más. No aparece nunca. Solo existe lo que ha dejado escrito.

## Lo escrito (`src/messages/`, `src/config/messages.ts`)

Frases cortas a mano, fuera del paso. No explican nada, no dan instrucciones útiles y no dicen quién las ha escrito.

| Cómo se lee | Dónde |
|---|---|
| Con la linterna | Túnel, pasillo de la casa, dormitorios, sala sin terminar, sala inmensa |
| Con la cámara, los prismáticos o el espejo | Dormitorio de la casa, estudio, retratos; la casa amarilla por dentro (del revés, para el espejo) y por fuera (para los prismáticos de la torre) |
| A simple vista | Cuarto pequeño: una raya por cada partida empezada. Parada y vestíbulo: solo tras haber estado en cierto sitio y haberse ido |
| En la imagen de un televisor | `den_feed` |
| Desde la torre | Una letra en la hierba; de cerca son franjas de tierra (`LETTER` en `places/layout.ts`) |

- Algunas dicen otra cosa cuando se han leído y se ha dejado el lugar más de un minuto. Nunca cambian con el jugador cerca. En la partida siguiente ya dicen lo segundo.
- El borrador las quita. Al rato, donde estaban, hay una respuesta. Si se borra también, no vuelve.
- `Messages` proyecta cada una sobre la pared con rayos. `check:play --only=messages` comprueba que todas caen enteras en una pared y que solo se leen con lo que toca.

Para añadir una: su texto en `strings.ts` y su línea en `MESSAGES`.

## La presencia de más (`src/entities/second/`)

No tiene cuerpo. Es una sombra que repite los movimientos del jugador con retraso, o una figura que solo está en el reflejo.

## Herramientas (`src/tools/`)

No hay armas y Cada una está siempre en el mismo sitio en la primera partida; en las siguientes puede estar en otro.

| Herramienta | Dónde, la primera vez | Para qué sirve |
|---|---|---|
| Linterna | Túnel | Alumbra; revela dibujos y frases en algunas paredes |
| Prismáticos | Torre | Acercan, y dejan ver lo que a simple vista no está |
| Cámara | Casa amarilla | Foto que se revela en la mano y queda guardada. Capta lo que no se ve |
| Radio | Parada del autobús | Capta el otro mundo |
| Caja de música | Tienda | Suena 15 s, y su melodía se extiende |
| Espejo | The Burrows | Muestra lo que hay detrás, y lo que se ha escrito para él |
| Borrador | The Burrows | Tres usos. Quita algo escrito, o corta lo que esté pasando |
