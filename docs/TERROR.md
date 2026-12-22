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

## Acontecimientos de The Burrows

| Id | Qué ocurre | Condición | Máximo |
|---|---|---|---|
| `den_television` | Un televisor se enciende en una sala vacía | No ver la sala | 4 |
| `den_feed` | El televisor del salón muestra el salón, con alguien detrás de quien mira. Está más cerca cada vez que se aparta la vista | Haber salido del salón; intenso | 1 |
| `applause` | Aplausos desde unas butacas vacías | Cerca del plató, o sobre el escenario encendido | 4 |
| `furniture` | Los muebles del salón, la cocina y el vestíbulo están en otro sitio | Conocerlos y no verlos | 2 |
| `extra_bed` | Una cama más, hecha y abierta | Haber visto los dormitorios | 1 |
| `dolls_turn` | Los muñecos de la tienda miran a la puerta | Haber estado en ella | 1 |
| `visitor` | Hay alguien al fondo de un retrato; cada vez menos al fondo. Al final nunca estuvo | Haber visto los retratos | 2 |
| `hills_inside` | Viento y pasos en hierba dentro de una sala; callan al entrar | No verla | 3 |
| `other_view` | Las ventanas pintadas muestran otro exterior | No verlas | 2 |
| `lamps_out` | Se va la luz de la sala unos segundos | Estar en ella | 2 |
| `pantry` | La despensa da a un pasillo, y el pasillo a un salón que no cabría ahí. Dura mientras haya alguien dentro | Conocer la cocina; raro, con prioridad | 2 |
| `the_show` | El programa se emite como siempre | No ver el plató | 3 |
| `he_watches` | Alguien muy cerca de los televisores | No ver esa sala | 2 |
| `he_faces` | Alguien de cara a la pared | Pasados 200 s | 3 |
| `he_visits` | Viene a ver quién es | Pasados 90 s sin nadie; intenso | 4 |

Para añadir uno: un fichero en `src/horror/events/` que implemente `HorrorEvent`, y su línea en `index.ts`.

## La figura lejana (`src/entities/distant/`)

Busca una cresta visible donde su silueta quede contra el cielo, siempre fuera de cámara. Mira al jugador. Si se la observa unos 7 segundos inclina la cabeza; a los 15 levanta un brazo. Si se deja de mirar puede cambiar de sitio o desaparecer. A menos de 52 m se da la vuelta y se marcha por donde antes se la pierda de vista. No se la puede alcanzar.

## El gigante (`src/entities/first/`)

Asoma detrás de la línea de colinas, casi del color del aire. Gira la cabeza muy despacio. Si se lo mira unos 11 segundos, se hunde.

## La presencia de más (`src/entities/second/`)

No tiene cuerpo. Es una sombra que repite los movimientos del jugador con retraso, o una figura que solo está en el reflejo.

## El presentador (`src/entities/happy/`)

Su sitio es el plató, donde hace el programa para butacas vacías. También mira televisores, se queda de cara a la pared o viene andando por los pasillos. Gesticula demasiado y aguanta cada gesto un momento de más; cuando nadie lo mira camina como cualquiera. No persigue a la carrera.

Si llega hasta el jugador no hay muerte ni pantalla final. Los ojos se abren en otra parte (los dormitorios, frente a los televisores o la cama de casa) y a menudo falta una herramienta. Lo perdido está en el mostrador de la tienda.

## Herramientas (`src/tools/`)

No hay armas y ninguna elimina a nadie para siempre. Cada una está siempre en el mismo sitio en la primera partida; en las siguientes puede estar en otro.

| Herramienta | Dónde, la primera vez | Para qué sirve | Cómo reaccionan |
|---|---|---|---|
| Linterna | Túnel | Alumbra; revela dibujos en algunas paredes. Falla cerca de alguien | El presentador aparta la cara |
| Prismáticos | Torre | Acercan, y dejan ver figuras que a simple vista no están | |
| Cámara | Casa amarilla | Foto que se revela en la mano y queda guardada. Capta lo que no se ve | El presentador posa; la figura lejana se marcha |
| Radio | Parada del autobús | Capta el otro mundo. El ruido crece cuando hay alguien cerca | |
| Caja de música | Tienda | Suena 15 s, y su melodía se extiende | El presentador baila; la figura lejana se queda a escuchar |
| Espejo | The Burrows | Muestra lo que hay detrás. A veces, a alguien que no está | |
| Borrador | The Burrows | Tres usos. Hace desaparecer un rato a quien se tenga delante, o corta lo que esté pasando | Vuelve al cabo de un par de minutos |

## Previstas, sin implementar

`unfinished` y `other` existen solo como identificadores en `EntityId`.
