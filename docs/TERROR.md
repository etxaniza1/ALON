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
| `stillness` | El viento, la hierba y las nubes se detienen; se oye una puerta | Fuera | 2 |
| `extra_steps` | El jugador se para y se oyen dos o tres pasos más detrás | Fuera, tras andar un rato | 3 |
| `second_place` | La mesa de la cocina aparece puesta para dos, y se queda así | Haber visto la cocina y no estar en ella | 1 |
| `front_door` | La puerta principal no está como se dejó | Haber entrado; no estar mirándola | 3 |
| `television` | El televisor se enciende y muestra la casa desde fuera, vacía. Cada vez que se aparta la vista, la imagen está tomada desde más cerca de la puerta | Estar en otra habitación | 1 |
| `knocking` | Tres golpes en la puerta del sótano, desde abajo | Estar quieto dentro, con ella cerrada | 1 |
| `second_shadow` | Una sombra de más | Andando, pasados 4 minutos | 2 |
| `stuck_cloud` | Las nubes corren y una no | Fuera | 1 |
| `other_letter` | La carta dice otra cosa | Haberla leído y estar lejos | 2 |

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

- **Sin escribir**: sonidos y sombras sin nadie detrás.
- **Olvidado**: los lugares, los objetos y una estatua, sentada tras la despensa, cuando no es una despensa; se la oye respirar.
- **Despierto**: alguien más. No aparece nunca. Solo existe lo que ha dejado escrito.

## Lo escrito (`src/messages/`, `src/config/messages.ts`)

Frases cortas a mano, fuera del paso. No explican nada, no dan instrucciones útiles y no dicen quién las ha escrito.

| Cómo se lee | Dónde |
|---|---|
| Con la linterna | Pasillo de la casa, escalera del sótano, dormitorios de abajo, sala sin terminar, sala inmensa |
| Con la cámara, los prismáticos o el espejo | Dormitorio de la casa, estudio, retratos; el baño (del revés, para el espejo) y la fachada (para los prismáticos, desde la colina) |
| A simple vista | Sótano: una raya por cada partida empezada. Vestíbulo de abajo: solo tras haber estado en cierto sitio y haberse ido |
| En la imagen de un televisor | `den_feed` |

- Algunas dicen otra cosa cuando se han leído y se ha dejado el lugar más de un minuto. Nunca cambian con el jugador cerca. En la partida siguiente ya dicen lo segundo.
- El borrador las quita. Al rato, donde estaban, hay una respuesta. Si se borra también, no vuelve.
- `Messages` proyecta cada una sobre la pared con rayos. `check:play --only=messages` comprueba que todas caen enteras en una pared y que solo se leen con lo que toca.

Para añadir una: su texto en `strings.ts` y su línea en `MESSAGES`.

## La presencia de más (`src/entities/second/`)

No tiene cuerpo. Es una sombra que repite los movimientos del jugador con retraso.

## Herramientas (`src/tools/`)

No hay armas y Cada una está siempre en el mismo sitio en la primera partida; en las siguientes puede estar en otro.

| Herramienta | Dónde, la primera vez | Para qué sirve |
|---|---|---|
| Linterna | Casa, cocina | Alumbra; revela dibujos y frases en algunas paredes |
| Prismáticos | Casa, salón | Acercan, y dejan ver lo que a simple vista no está |
| Cámara | Casa, dormitorio | Foto que se revela en la mano y queda guardada. Capta lo que no se ve |
| Radio | Casa, cocina | Capta el otro mundo |
| Caja de música | Tienda | Suena 15 s, y su melodía se extiende |
| Espejo | The Burrows | Muestra lo que hay detrás, y lo que se ha escrito para él |
| Borrador | The Burrows | Tres usos. Quita algo escrito, o corta lo que esté pasando |
