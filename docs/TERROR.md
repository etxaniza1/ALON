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
| `phone_rings` | Suena un teléfono en un poste del prado, nueve veces | Haber visto la casa, pasados 200 s, a menos de 160 m | 2 |

## Lo que hay por The Hills (`src/world/hills/hints/`)

Encargo del autor (2026-12-29): The Hills es mucho más que la casa. Lo demás no se puede visitar, pero se tiene que notar que está. Cada cosa deja una pregunta y ninguna se contesta. Qué cosas son lo eligió Claude. El 2026-12-30 el autor mandó quitar las casas a medio hacer del horizonte, las estacas de donde se despierta y el sol con cara que se asomaba a las ventanas: no se vuelven a poner sin preguntar.

| Qué | Dónde | Qué se puede hacer |
|---|---|---|
| Un cartel con la población. El número va en una chapa, y debajo hay otras | De camino a la casa | Levantarlas una a una; al rato caen solas. Detrás del cartel hay algo escrito |
| Una silla de cara a la casa, sin hierba debajo | El prado, delante | Sentarse. A los 7 s se enciende el televisor de la casa, y dentro muestra lo que se ve desde la silla |
| Cuatro respiraderos, uno con cada palo, en fila. Uno está cortado | Al oeste de la casa | Mirar. De los otros tres sale aire |
| Una línea de postes numerados que no empieza ni acaba, y da luz a la casa | De un lado a otro del mundo | Seguirla. En el poste siguiente al de la casa hay un teléfono: «Descolgar» y «Colgar» |
| Una escalera enorme sin terminar | En el horizonte | Nada: no se acerca nunca |

- Al teléfono no hay nadie. Solo si se coge cuando suena se oye algo: la primera vez, alguien que no llega a decir la palabra; la segunda, pasos en la hierba. El cable es corto.
- Los respiraderos están donde estaban las celdas que hubo debajo. Ya no salen de `lab/layout.ts`.
- `check:play --only=hints` lo prueba todo.

## Acontecimientos tras la puerta azul

`tried_handle` y `passing_by` son del pasillo, que está guardado: hoy no ocurren. Los otros tres, sí, dentro del instituto.

| Id | Qué ocurre | Condición | Máximo |
|---|---|---|---|
| `tried_handle` | Alguien prueba, desde dentro, una puerta por la que se acaba de pasar | Andar unos segundos por el pasillo | 2 |
| `passing_by` | Una sombra cruza sin prisa por detrás del cristal de las últimas puertas, con sus pasos | Acercarse a ellas mirándolas | 1 |
| `across_yard` | Pasos al otro lado del patio, siempre a media vuelta; se paran un momento después que el jugador | Andar unos segundos por la galería | 3 |
| `loudspeaker` | Se enciende un altavoz, alguien coge aire y lo apaga | Estar en una sala con altavoz | 2 |
| `overhead` | Arrastran sillas en el piso de arriba, donde sobre el comedor no hay ninguno | Quedarse quieto en el aula o el comedor del instituto | 2 |

Fuera del director, una vez por partida, suena a lo lejos un timbre al que le falta la última nota. Y las lámparas se apagan detrás.

## El doble reflejo del baño (`src/entities/jester/`, `src/tools/uses/twice.ts`)

De espaldas al espejo del baño y con el de mano en alto, en el de mano se ve el del baño, y dentro hay alguien detrás del jugador. A simple vista no está, ni en uno solo de los dos espejos, salvo una vez: en la escena de más abajo. No es una amenaza: mira, y se va.

- Ya está ahí en el primer momento en que se puede ver ese reflejo: nunca se le ve llegar.
- Desaparece de un fotograma al siguiente, 0,6 s después de quedar bien a la vista, y como mucho 1,4 s después de empezar a verse. Puede volver tras 90 s sin mirar.
- Con «Evitar momentos visuales intensos» no aparece.
- Hay que buscar un cristal dentro del otro girándose, como con dos espejos de verdad. `Twice` mide qué parte se ve, sin contar lo que tapa la cabeza. Solo ese reflejo recibe `TWICE_LAYER`.

Los números están en `CONFIG.twice`. `npm run shots -- twice twiceafter` lo enseña y `check:play --only=twice` lo comprueba.

Para añadir uno al director: un fichero en `src/horror/events/` que implemente `HorrorEvent`, y su línea en `index.ts`.

## La escena del baño

La primera vez que se le ve, el juego toma el mando algo menos de dos minutos (`src/cinema/Gift.ts`, tiempos en `src/config/gift.ts`). Con el sol del bosque, es lo único del juego en lo que alguien habla con el jugador.

1. En el cristal dentro del cristal, él se asoma por un lado, saluda moviendo los dedos y mira a los ojos (`Jester.lurk`). Todo calla. El jugador se gira de golpe hacia el espejo del baño y no hay nadie; lo busca a un lado y a otro.
2. Levanta otra vez el espejo de mano y está justo detrás. El reflejo deja de imitarle y lo mira. Dura poco más de un segundo.
3. Baja el espejo y se gira otra vez de golpe. No hay nadie, ni en la habitación ni en el cristal. Cuando ha dado tiempo a comprobarlo, él salta del espejo de la pared a su cara, y todo se vuelve negro (encargo del autor, 2026-12-25).
4. No queda nada: ni baño, ni suelo, ni ruido. El protagonista se vuelve y no hay nadie. Lo oye a su espalda: está cabeza abajo, muy cerca y con un dedo en los labios, y se da la vuelta. Cuando le preguntan quién es, hace una reverencia entera, con un pie atrás, y desde abajo levanta la vista. Hablan de por qué está aquí el protagonista; las frases están en `config/voice.ts` y ninguna explica nada.
5. Él enseña un as de corazones y le da la vuelta. El rojo se vuelve negro, y al corazón le salen dos cuernos, tres cascabeles y un cuello de puntas: es la carta que no es de ningún palo. La letra de las esquinas se borra. Él se inclina y sopla: la tinta deja el papel y va a la mano derecha del jugador, que la ha levantado delante de los ojos; la carta arde (`src/cinema/Card.ts`).
6. En el dorso de la mano, la tinta corre y se recoge en ese mismo gorro, pequeño, sobre el nudillo del índice, donde empieza el dedo. De él sale una línea hasta el centro de la mano, y allí se dibuja un aro con un rombo y doce puntas alrededor, como las de un cuello.
7. Él saca otro naipe y se lo lanza. El índice del jugador sube solo, la tinta corre hasta la punta y de ella salen trece naipes que forman una rueda. El suyo da en ella y vuelve; él lo coge al vuelo, contento. Luego se acerca y le cubre los ojos con la mano.
8. El protagonista despierta en el suelo del baño. Fuera es de noche. Se levanta, y ahí acaba (`WAKING`; las cámaras son las del despertar del principio, en `player/Opening.ts`).

- El negro es una capa de dibujo (`VOID_LAYER`): la cámara y el espejo de mano solo ven esa y el cuerpo del protagonista. Nadie se mueve del baño.
- Desde la escena, en The Hills no hay sol ni día: cielo negro, y dentro de la casa solo lámparas. Dura hasta que se vence al sol del bosque, que es quien falta en el cielo (`Game.dark`, `NIGHT` en `rendering/shared.ts`).
- El bufón no se ríe ni enseña los dientes sin hablar. Cada frase tiene su postura y su cara (`acts` en `config/gift.ts`; cómo es cada una, en `entities/jester/acting.ts`). Lo que siente el protagonista se le ve en los espejos (`feels`).
- La marca no es una pica ni ningún otro palo, por encargo del autor (2026-12-26). Qué tienen que ver quien la da y quien la recibe no se dice en ninguna parte: ni en una frase ni en un objeto. El dibujo está en un solo sitio, `src/rendering/joker.ts`.
- Es obligatoria: sin ella la llave no abre la puerta azul, que solo se puede probar. Las dos pistas son ese gorro, pequeño, dibujado en esa puerta y junto al espejo del baño. Nadie dice qué significan.
- Por eso ocurre aunque estén evitados los momentos intensos. Con el movimiento de cámara reducido los giros y los acercamientos son cortes, y con él o con los momentos intensos evitados no hay salto: se hace el negro y ya está.
- Se puede pausar. Solo se puede saltar si ya se ha visto en otra partida. Si se sale a mitad, se repite.
- Después él sigue apareciendo de vez en cuando en el doble reflejo, y se va en cuanto se le ve.

### Lo que puede hacer el índice

El poder es del protagonista y no de un objeto (encargo del autor, 2026-12-26). El espejo de mano no cambia ni devuelve nada: solo sirve para dar con el bufón y para leer lo escrito del revés, y tras la escena vuelve al bolsillo.

- Con la mano vacía, el mismo botón de usar; con algo en ella, clic derecho o R. En el móvil tiene botón propio (`TouchControls.setPower`). Lo que haya en la mano se guarda solo.
- Sube el índice, la tinta de la marca trepa por él y salen los naipes (`src/power/`, números en `config/power.ts`). Dura unos segundos, algo más si ha devuelto algo, y otra pulsación lo recoge antes.
- Mientras la rueda está abierta, lo que alguien le lance al jugador vuelve contra quien lo lanzó. Los naipes se dan la vuelta y en medio se estampa la marca un momento, más tenue si se evitan los destellos. Contra un golpe directo no sirve. Las distancias están en `CONFIG.rebound`.
- Tiene que venir por el aire, hacia el jugador y por delante (`Thrown.meets`). Por la espalda no lo para.
- Vuelve más deprisa de lo que vino, y del revés, como un naipe al que se da la vuelta.
- Quien lanza algo llama a `Thrown.toss` y se pasa a sí mismo como `Thrower`: dónde está y qué le ocurre si se lo devuelven (`struck`).
- Lanzan cosas la máquina de pelotas del laboratorio, que no hace daño, y quien hay en el bosque.
- **De cerca, corta** (encargo del autor, 2026-12-27), pero solo después de la escena de la salida. Con el índice en alto, clic derecho o R: la rueda se cierra a lo largo del dedo en una guadaña de trece naipes y cruza de lado a lado. En el móvil, el mismo botón: la primera vez levanta el índice y las siguientes cortan. Se puede encadenar, cada vez hacia el otro lado y con algo más de fuerza. Mientras corta no devuelve nada: hay que elegir. Números en `CUT`.
- Quien se deje cortar lo dice con `Zone.reachable()` y decide qué le pasa (`Near.cut`). Hace falta estar a menos de unos dos metros, tenerlo delante y que no haya una pared en medio.

## La escena de la salida (`src/cinema/Lesson.ts`, `src/config/lesson.ts`)

Encargo del autor (2026-12-27, y desde el 2026-12-29 en este sitio): al salir del laboratorio, pasadas las últimas puertas (`LAST`), vuelve el bufón. Así se llega al bosque con las dos maneras de defenderse. No explica nada: dice un par de palabras, en su mundo negro.

1. De repente, sin nadie a la vista, un chasquido de dedos y todo se queda negro. Un instante después, él está ahí, de pie (encargo del autor, 2026-12-28: nada de verlo antes). El protagonista lo reconoce, sin miedo ni entusiasmo.
2. «Not all of them... throw things.» Se acerca, saca un naipe y lo sostiene delante. «Closer.»
3. Y espera. Se ve qué botón hay que pulsar (el lado del ratón que se ilumina; en el móvil, solo ese botón, que late), sin una palabra de para qué. Si no se hace nada, a los siete segundos el índice sube solo, y poco después corta solo: la escena nunca se atasca.
4. El naipe queda en dos mitades. Él se echa atrás, encantado: «Ooh... sharp.» Se lleva un dedo a los labios, otro chasquido, y el pasillo está vacío.

Mientras está todo negro, el mundo se para: nadie se acerca entretanto. Quien siga una partida en la que ya había pasado de ahí se lo encuentra donde esté, a los dos segundos y medio.

La primera vez no se puede saltar; en otra partida, sí.

## La vida (`src/player/Life.ts`, `src/config/life.ts`)

Encargo del autor (2026-12-27). Cinco naipes arriba a la izquierda, a la vista donde hay quien puede hacer daño, que se queman de arriba abajo con cada golpe. Sin golpes un rato, se curan solos. Si no queda ninguno, los ojos se cierran y se abren donde se entró a ese mundo: el pie de la escalera en el bosque, el vestíbulo en el instituto. No se pierde nada de lo que se lleva ni de lo que se sabe.

## El laboratorio (`src/world/lab/`)

Un pasillo que se ha hundido a la mitad, y nada más hasta la salida (encargo del autor, 2026-12-29: antes había cuatro celdas y una máquina). Se rodea por la sala donde los pesaban, con sus alturas marcadas en la pared, un pozo con un palo pintado en cada cuarto del suelo y el centro vacío, archivadores (uno sin nombre) y, abajo del todo, un aro roto con cuatro puestos vacíos alrededor. Nadie dice qué pasó: no se explica ni aquí ni en los papeles.

La salida se abre con las dos mitades hechas, en cualquier orden: lo que buscaban, abajo, y lo que era de cada uno, arriba. Con una sola, la última luz de la caja parpadea.

### Donde vivían (`Home.ts`)

Encargo del autor (2026-12-29): cuartos separados para los cuatro palos, una zona de juegos, un comedor, un baño y lo que se pudiera añadir. Qué hay en cada sitio y qué ocurre lo eligió Claude. El 2026-12-30 pidió que todo fuera mucho más amplio, con la zona de juegos como un parque de niños: ahora es una sala de 24 por 18 metros, con césped de rollo, caminos, árboles de mentira y el cielo pintado también en el techo, y los cuartos dan a ella con su porche cada uno. La cocina, la lavandería y la despensa son de entonces.

- **Lo que falta.** En cada cuarto se ve la marca de algo con la forma de su palo. Está en otra parte, a la vista: ♥ un cojín en la quinta silla del comedor, ♠ una pala boca abajo en el arenero, ♣ una planta en la ducha y ♦ una cometa contra el cielo pintado. Se cogen, van en la mano izquierda y cada una solo se deja en su sitio. En el pasillo se enciende la luz de ese palo.
- **Lo que contesta.** Al dejar cada una, algo responde una vez: golpes al otro lado de la pared, pájaros, un balón que alguien suelta, pasos por el jardín. Con las cuatro, en el comedor se han levantado de la mesa, y se oye.
- **El jardín.** Las ventanas dan a un día de cinco metros de fondo, pintado en tablas. Se entra por detrás del baño, y ahí está también el interruptor que apaga el sol. Quien lo apaga oye pasos hasta que lo enciende.
- **El parque.** Hay columpios, dos toboganes, balancín, tiovivo, dos bichos con muelle, una bóveda de barras, un tubo por el que se pasa agachado, un arenero y una casa pequeña en la que se entra. Menos la bóveda, todo se usa, y casi todo tiene a alguien más: el columpio de al lado empieza a moverse al rato de sentarse en uno; el balancín, que había bajado con quien se sienta, sube; el tiovivo lo para alguien en cuanto no se mira; y después de tirarse, se oye que le toca a otro. No se ve a nadie nunca.
- **La cocina y lo demás.** La persiana entre la cocina y el comedor se sube y se baja; a quien se sienta en la quinta silla se la levantan un poco desde dentro. El fogón, el grifo y la lavadora funcionan. Al piano le contesta una quinta nota. En la despensa hay cinco estanterías, una por palo y otra sin nada en las latas. En el baño, de cuatro puertas hay una con el pestillo echado: si se intenta abrir, llaman desde dentro, y al volver está abierta y vacía. El armario del ♥ no se queda abierto mucho tiempo.
- **Lo que sigue solo.** El columpio se mueve cuando no hay nadie y se va parando al entrar. El caballito, mientras no se mira. En la pizarra, alguien juega al tres en raya: contesta solo cuando se aparta la vista, y nunca pierde.
- **Lo que se usa.** Una máquina lanza pelotas blandas, por si se quieren devolver: no hacen daño, y con tres se encienden sus luces. El grifo empaña el espejo, y sale lo que alguien dibujó en él. En la quinta silla se puede uno sentar.
- Los números están en `CONFIG.home` y `CONFIG.yard`.

### Lo que buscaban (`Search.ts`)

Encargo del autor (2026-12-29): el laboratorio tiene que ser mucho más ancho, con zonas que se desbloqueen, y se tiene que notar que allí se buscaba a alguien. A quién no se dice nunca: solo sale el gorro. Cómo, lo eligió Claude.

Junto a la salida hay una caja con cuatro luces, una por palo, y otra igual al pie del pozo. Empiezan apagadas, y cada una se enciende al terminar lo suyo. No hay llaves, flechas ni orden escrito: las puertas llevan su palo encima.

1. **♦, el motor.** Una rueda lo arranca. Con el motor parado no aguanta ninguno: al caerse, el motor da un tirón, algo suena en la rueda y el protagonista lo dice. De los cinco interruptores, los cuatro con palo se caen a los segundos que dice la hoja; el que no tiene nada aguanta, y al caerse dos distintos el protagonista se fija en él. Vuelve la luz y se abren dos puertas.
2. **La aguja.** Con luz, la grande y las doce pequeñas de las paredes dan vueltas y se paran apuntando a quien juega, vaya donde vaya. En realidad apuntan un poco por detrás de su espalda.
3. **♣, la balsa.** Tres ruedas la vacían por tramos, y cada una solo se alcanza cuando ha bajado el agua de la anterior. Debajo hay un gorro pintado en toda la pared y cuatro sillas. Mientras se está en el fondo, alguien sale mojado y se va hasta debajo de la aguja.
4. **♥, la sala muda.** Se llega por los archivadores (119 búsquedas; en una, alguien se rio) y por una mesa con las colinas, donde todos los hilos van a la casa. Hay que sentarse y estarse quieto unos 25 s mientras algo se acerca por detrás. Mirar alrededor lo retrasa. A los 80 s acaba igual, y se puede uno levantar cuando quiera. Al volverse hay otra silla.
5. **Las cinco cartas.** Con los dos anteriores se abre la puerta que no tiene nada en el letrero, y detrás están las rejas (más abajo, «Lo que no se podía dejar suelto»). Se levante la que se levante, siempre es la misma; la tercera vez lo son las cinco. Entonces se enciende la quinta celda, con lo que hizo falta para tenerla cerrada.
6. **♠** es la otra mitad: lo de «Donde vivían».

Hay cosas que pueden no verse: un cajón que se abre solo, una cinta con un chasquido que luego suena detrás, y un ascensor de cinco pisos que nunca llega. Los números están en `CONFIG.search`.

### Detrás de la quinta celda (`Trial.ts`)

Encargo del autor (2026-12-30): esa zona, mucho más grande, con zonas de experimento y más incógnitas. Qué hay lo eligió Claude. No se dice en ningún sitio para quién era.

**Una sola regla, que se aprende sola: nada se mueve mientras se mira.** Una puerta sin tirador, en la celda, se abre al acercarse. Detrás, un ropero con batas cada vez más grandes y la última percha vacía, y una nave con la fachada de la casa de The Hills. Junto a ella, un poste con tres luces apagadas, una por prueba, en el orden que se quiera:

1. **Lo que cae** (`drop`). Una palanca suelta una bola roja, que se queda en el aire mientras se la mira. Al apartar la vista, la primera cae, la segunda sube y la tercera no está.
2. **Lo que está lejos** (`long`). Un pasillo que se repite cada cuatro metros: mirando al final no se llega nunca; de espaldas, sí. Al otro lado, un parque para uno solo.
3. **Los que miraban** (`stood`). Una silla frente a un cristal, con cinco sillas vacías detrás. Cada vez que se aparta la vista, una se vuelve hacia quien está sentado.

Con las tres se encienden los focos, uno a uno, y se abre la puerta de la casa. Dentro hay un cuarto pequeño donde alguien ha dormido. Al entrar ahí las agujas dejan de señalar a quien juega: señalan al aro del pozo. Una partida que ya tenía hechas las cartas lo conserva.

Zen da las pistas con lo que dice: «It won't fall while I'm looking», «I'm not getting any closer». Hay además una sala de trabajo que se puede dejar sin ver. Los números están en `CONFIG.trial`.

### El aro (`Rift.ts`)

Encargo del autor (2026-12-30): la sala del aro roto, mucho más grande y mejor, porque es de las partes más importantes. Qué pasa en ella lo eligió Claude, y no se explica.

Desde el pie del pozo se baja por una escalinata a una nave con un aro reventado, trozos de cosas parados en el aire, algo que late en lo alto y, delante de todo, una tarima para una sola persona. Uno se puede subir cuando quiera. Antes de haber visto lo de detrás de la quinta celda, una de sus ocho luces lo intenta y se apaga. Después se encienden las ocho y el aro se abre, pero no aguanta.

Por encargo del autor (2026-12-30), lo que se hizo allí **salió mal**: no se abrió ningún paso. Alrededor de la tarima hay cuatro puestos (`PODS`), uno por palo, vacíos y abiertos desde dentro, cada uno a su manera: el ♦ lleno de cristales, el ♣ reventado por raíces, el ♠ cortado de un lado a otro y el ♥ como agua que se ha parado. Al subirse, los cuatro letreros se encienden, el latido de arriba se acelera y los puestos ceden uno detrás de otro; con cada uno el aro pierde fuerza, hasta que revienta. En la oscuridad cuatro se van, cada uno hacia una pared, y solo queda un latido: el de quien está subido. Al volver la luz hay cuatro rastros que empiezan descalzos y acaban en otra cosa, y ninguno va a la puerta. La hoja de la mesa y la del despacho de arriba lo insinúan; ninguna lo cuenta. Cerca del aro, sin subirse, ya se oye un segundo latido que no va con el de la lámpara. Bajarse antes lo corta, y se puede repetir. Esto es lo que ahora pide la salida por esta mitad. Los números están en `CONFIG.rift.portal`.

### Lo que no se podía dejar suelto (`Rift.ts`)

Encargo del autor (2026-12-30): que se note cuánto hizo falta para guardar lo que había en la quinta celda. Entre la nave de la aguja y las cartas hay tres rejas seguidas. Un botón abre la primera, que se cierra detrás de quien pasa. Junto a la segunda, un reloj dice cuántos hay ahí dentro: primero uno y luego dos. No abre hasta que vuelve a decir uno, y eso pasa al darse la vuelta y ver que no hay nadie. Quien no lo haga sale igual a los 34 s. La tercera la reventaron desde el otro lado. En la celda quedan los hierros, las cadenas cortadas y las cámaras. Los números están en `CONFIG.rift.lock`.

### Donde se entrenaba (`Field.ts`)

Encargo del autor (2026-12-30): un campo de batalla. Está detrás del pasillo de arriba, y nada depende de él. Un poste empieza tres rondas de pelotas que salen de tres cañones, con parapetos para cubrirse. No hacen daño; devolverle dos a un cañón lo para. Al acabar se apaga todo un momento: hay una silueta más, y todas miran a quien juega. En el marcador aparece una quinta fila. Los números están en `CONFIG.field`.

### Donde se estudiaba (`Study.ts`)

Encargo del autor (2026-12-30): al pie de las escaleras del pozo hay una puerta en la pared, y detrás la clase, frente a la sala del aro. Cuatro pupitres, en los que se puede uno sentar, y un proyector con seis imágenes. Tras la última, que está vacía, el proyector pone otra él solo: esa misma sala, ahora. Los números están en `CONFIG.study`.

## Quien hay en el bosque (`src/entities/sun/Stalker.ts`)

Un bosque viejo, de día, sin sol en el cielo. La luz la trae él: todas las sombras se alejan de donde está y giran cuando se mueve. Quien se fije sabe por dónde anda, hasta que él mismo la apaga. Es el sol de The Hills con cuerpo, por encargo del autor (2026-12-25). No se dice en ningún sitio.

0. **No está, y no sale por casualidad.** Por el bosque hay veinte rayos suyos clavados en el suelo (`TRAIL` en `layout.ts`, `Trail.ts`). Solo arde uno, y es lo único con color. Al llegar a él se apaga, y se enciende otro más adentro, a la vista desde el anterior; la luz del bosque viene de ese rayo, así que las sombras también lo señalan. Con cada uno queda menos día. Quien no los siga no encuentra a nadie, tampoco en el claro. Por encargo del autor (2026-12-25): algo tiene que llevar hasta él. **No se le ve hasta el final**, por encargo del autor (2026-12-29): antes se le entreveía de pie donde iba a arder el siguiente, y eso le quitaba el miedo. Cuatro veces (`CONFIG.trail.dark`), entre que uno se apaga y el siguiente arde, se oyen allí tres pasos, y nadie. Una partida guardada a medio camino tampoco lo saca antes.
   Para no perderse, por encargo del autor (2026-12-29), sin flechas ni mapa: el cielo y la niebla se ven cálidos hacia el rayo que arde, desde todo el bosque y más cuanto más cerca (`CONFIG.dawn`, `lampGlow.ts`), y junto a cada rayo ya apagado queda encendido un farolillo (`Lamps.ts`). En los troncos marcados hay otros: el siguiente de cada camino brilla un poco y al pasar se queda encendido, hasta que su luz vuelve a la piedra. De quién son, no se dice. En la oscuridad del combate se apagan todos.
1. **Primero quiere ser su amigo**, por encargo del autor (2026-12-27). Está sentado en un claro quemado, con todos los troncos tumbados hacia fuera, de cara a quien llega y con una cara amable que solo tiene boca, sin ojos ni nariz (`kind.webp`), por encargo del autor (2026-12-28). Nadie lo ve aparecer. Saluda con la mano desde lejos y a menos de 9,5 m (`CONFIG.stalker.wakes`) da los buenos días y se levanta. Vuelve el día. Mientras dura, nada de lo que hace hace daño (`CONFIG.stalker.kind`):
   - Habla con el protagonista, que le contesta con curiosidad.
   - Juega a lanzarle un rayo suyo, despacio, y espera que se lo devuelvan con el índice: lo coge con las dos manos y se alegra. Con dos le basta. Si no se lo devuelven, lo pide; a los cinco lo deja. Así se aprende, sin que nadie lo explique, lo que luego hace falta.
   - Se acerca, le da vueltas y le pide que se quede. La respuesta es que no.
   - Se sienta, se tapa la cara con las manos y llora. Se va parte de la luz. Al quitarlas sigue sin tener nada más que la boca. Entonces **se hace los ojos él mismo**, por encargo del autor (2026-12-29): acerca los dos índices, se los clava a la vez donde irían, da vueltas dentro hasta que son bastante grandes y los saca (`Ojos`, momentos en `EYES` de `Stalker.ts` y en `acts.py`). Los agujeros arden por el borde, y de ellos baja algo oscuro que ya no se le quita. Agacha la cabeza, y cuando la levanta tiene ojos y nariz y mira. Se levanta enfadado, vértebra a vértebra.
   - Irse también es que no: pregunta una vez adónde va, y a los seis segundos se enfada. Cortarle también. Si están lo bastante cerca para verlo (`kind.sees`), se hace los ojos de pie.
   - Las manos acompañan lo que dice (`GESTURES`): se dibuja la sonrisa con un dedo, se lo piensa, enseña lo que hay alrededor, abre los brazos, se abraza solo.
2. **Enfadado, lanza y pega**, y es tres cosas distintas, una detrás de otra. Por encargo del autor (2026-12-25): tres fases, de menos a más *creepypasta*, con palabras. Pasa de una a otra cada tres rayos que le devuelven (`each`); nueve lo derriban.

| Fase | Cómo es | Qué hace | Qué queda de luz |
| --- | --- | --- | --- |
| Primera | La cara se le empieza a agrietar | Lanza, corre a cuatro patas y pega con la mano | Tarde |
| Segunda | Las grietas arden y el cuerpo se le hace carbón, con brasas debajo | Además, a veces lanza tres rayos a la vez, y a veces devuelve de un manotazo el que le devuelven | Cielo de incendio |
| Tercera | Quemada del todo: ceniza, dos huecos negros con un punto blanco, demasiados dientes. Más alto | Todo eso, y se apaga y sale por otro lado (más abajo). No se le ve moverse, solo haberse movido (`still`), corre más si nadie lo mira (`unseen`), y a ratos lleva la cabeza mal puesta | Ninguna: es de noche |

- **No está encorvado, ni siempre igual**, por encargo del autor (2026-12-29). Cada fase tiene su manera de estar, de andar y de rugir (`STANDS`, `WALKS`, `ROARS`): la primera, erguido y con los brazos colgando; la segunda, abierto y con las garras en alto, y golpea el suelo; la tercera, tieso como un poste con la cabeza caída. Lanza de tres maneras y pega de tres (`THROWS`, `HANDS`), nunca dos veces seguidas la misma. El que lanza de lado, desde el otro hombro, son siempre tres rayos: se ve venir.
- **A ratos se luce** (`taunt`, `CONFIG.stalker.taunts`): llama con la mano, se cruje el cuello, o aplaude si acaba de hacer daño. En la tercera, no.
- **De cerca se le puede cortar** (`reachable`), y vale lo mismo que un rayo devuelto. Le entra mientras está quieto, se luce, busca, prepara un rayo o acaba de fallar un golpe; no mientras ruge, corre hacia alguien, pega o está en el suelo.
- **No se queda quieto**, por encargo del autor (2026-12-28): va de lado a lado sin dejar de mirar a quien tiene delante, mientras habla, lanza y espera (`sways`, `CONFIG.stalker.sways`), y más deprisa en cada fase. Se para cuando escucha que no, cuando llora y cuando cae. El rayo devuelto va a donde esté él, salvo que lo esquive.
- **Moverse le sirve de algo**, por encargo del autor (2026-12-29), que lo vio demasiado fácil. Enfadado cambia de ritmo al ir de lado (`paces`), cruza las piernas a la carrera y se inclina hacia donde va; salta tres metros a un lado (`leaps`); lanza en pleno salto (`flies`) o finge que lanza y lo hace después (`LanzarAmago`); y se quita de en medio del rayo que le devuelven (`dodges`). Para que se pueda vencer: no esquiva dos seguidos (`slips`), no esquiva cuando acaba de caer de un lanzamiento en el aire, y al caer de un salto o de una esquiva se le puede cortar. Con un jugador automático, las dos primeras fases duran el doble que antes; la tercera, lo mismo.
- **La vista lo sigue** (`CameraRig.follow`, `CONFIG.camera.follows`). Mirar a otro lado a mano la suelta, y vuelve a él al cabo de un momento. No lo sigue si se le da la espalda, ni en la oscuridad hasta que se le ha encontrado.
- **Tener el índice siempre en alto no basta** (`holds`): si lo ve en alto se guarda el rayo un rato, hasta que se baja, o deja de lanzar y va a pegar, que eso no se devuelve (`quits`, nunca dos veces seguidas). El zarpazo se tira hacia delante; hacia dónde se decide un momento antes, y se esquiva corriendo.
- **Lo que devuelve de un manotazo** vuelve más deprisa, y se puede devolver otra vez.
- **Donde cae un rayo, arde** unos segundos (`Fires.ts`, `CONFIG.stalker.fires`): no se puede estar quieto en el mismo sitio. En la tercera, además, alumbra.
- Entre una y otra **se deja caer**, encogido, y dice lo que no iba a decir. Mientras, no se le puede hacer nada, y se le puede mirar de cerca: la última frase la dice levantando la cara.
- **La tercera es de noche**, por encargo del autor (2026-12-26): se apaga todo menos lo que da él (`CONFIG.stalker.dark`). Del cielo queda lo justo para distinguir los troncos. Se le ve por el rayo que tiene en la mano, por la cara cuando la enseña, o por dos puntos blancos. Después de cada cosa que hace **se apaga**, no está en ninguna parte entre 1,5 y 2,6 s, y se le oye dar dos pasos donde va a salir. Salen primero los ojos y espera a que se le encuentre, cuatro segundos como mucho; luego el rayo se enciende en su mano, o corre. Nunca pega sin haberse dejado ver ni sale detrás de un tronco. En la segunda, la quinta y la novena vez que se apaga solo hay una cara a dos metros, menos de un segundo, que no hace nada.
- El índice en alto y de frente devuelve los rayos. Contra la mano no sirve: hay que correr, poner árboles por medio o bajar la escalera, donde no entra. Si dos rayos seguidos no sirven de nada, se cambia de sitio y se acerca.
- Si se le pierde de vista, vuelve al rato por detrás de un árbol, en la fase en la que estaba. Lo que no llegó a decir lo dice entonces.
- Al caer del todo se le vuelve la cara amable y la voz del principio. Se va cuando ha terminado de hablar.
- «Evitar momentos visuales intensos» deja la cara a medio quemar y quita los saltos, la cabeza torcida y el estirón. Los ojos se le abren solos, sin dedos. Tampoco hay noche cerrada, solo anochecer, ni se apaga, ni se le ve antes de llegar a él, ni sale su cara de cerca.
- Sus frases (`sun*` en `config/voice.ts`) cuentan lo suyo: que alguien lo dibujó y no pasó de la sonrisa, que se terminó él solo, que se asomaba a la ventana y nadie lo saludó, y que solo iba a ser el sol. Además, que hubo cuatro antes, que corrieron y que alguien leyó un nombre en voz alta. **No tiene nada que ver con nadie más de ALON**, por decisión del autor (2026-12-26): no habla de ningún otro ni por ningún otro. No se añaden otras sin preguntar.

- Los golpes gastan la vida (`CONFIG.stalker.hurt`). Al acabarse, se cierran los ojos y se abren donde acaba la escalera. Se conserva la fase, pero los rayos devueltos en ella hay que volver a devolverlos.
- Cuando cae, la luz se apaga con él. Su cuerpo desaparece cuando nadie lo mira, y después hay un sol en el cielo.
- Cuántos rayos se han apagado, hasta dónde se ha llegado con él mientras era amigo, si se ha enfadado ya y cuántos ha recibido (y con eso la fase) se guarda. Una vez enfadado no vuelve a ser el de antes.
- Los números están en `CONFIG.stalker` y `CONFIG.trail`.

### Los cuatro que pasaron antes

Encargo del autor (2026-12-29): que el bosque sea mucho más ancho, que se tarde en llegar al final y que cuente algo del mundo. Cómo, lo ha elegido Claude y está pendiente de su opinión. **No se explica en ningún sitio**; lo que hay escrito son seis tablas.

El séptimo rayo arde encima de la piedra del centro y no se apaga. Alrededor, cuatro piedras altas tienen un palo pintado con tiza y les falta su luz. Desde cada una salen marcas del mismo palo en los troncos, hasta donde está escondida. Se va en el orden que se quiera:

| Palo | Dónde | Cómo se llega a ella | Después |
|---|---|---|---|
| ♣ | En lo alto del puesto de caza | Los dos peldaños que faltan están por el suelo: uno junto a los asientos, otro junto a la última marca | Alguien da una vuelta por debajo y prueba la escalera |
| ♠ | Enterrada, en uno de nueve montones | Zumba de cerca. Otro ya estaba abierto, y en los siete restantes hay un dibujo sin terminar | Nada |
| ♦ | En el fondo de la charca | Una rueda en la orilla la vacía en tres vueltas | Tres golpes desde debajo de la trampilla, que no se abre |
| ♥ | En la mesa de una casa que solo tiene fachada | Por la puerta hay una habitación puesta para dos; por detrás, bosque | La puerta se cierra y llaman tres veces |

Cada luz que se arranca vuelve volando a su piedra, y todas las sombras del bosque giran con ella. Con las cuatro, al acercarse, se apagan una a una y el camino sigue por los tocones, el columpio y **el agujero** hasta el claro quemado. En el agujero no se ve el fondo. Lo que se empuja dentro tarda mucho en sonar, y algo contesta. Quien cae pierde la vida y despierta al pie de la escalera. Números en `CONFIG.hidden`.

Antes de encontrarse con él, el director puede hacer tres cosas más: un hacha lejos que se para un golpe después que el jugador (`axe`), pasos entre los troncos a su misma marcha (`between_trunks`) y algo que pasa por delante de la luz (`crossing`, solo si no se han evitado los momentos intensos).

### Lo que se encuentra en el bosque

Un roble enorme y hueco con una silla pequeña dentro, una charca, una piedra alta rodeada de doce (su sombra dice dónde está la luz), un árbol caído con sus raíces, un columpio que se está moviendo cuando se llega, tocones en corro alrededor de otro, peñascos y un puesto de caza al que le faltan peldaños. Desde la ampliación (2026-12-29), también un campo de montones de tierra, la fachada de una casa y un agujero. Los rayos pasan por el roble, los peñascos, la piedra y los tocones antes de llegar al claro quemado. Nada de esto se explica. En el columpio y en un tocón se puede uno sentar.

## Nadie

En The Hills no hay nadie, y no se ve moverse a nadie, salvo en el doble reflejo del baño. En el laboratorio tampoco. En el bosque sí. Lo que hay son los tres estados de [UNIVERSO](UNIVERSO.md):

- **Sin escribir**: sonidos y sombras sin nadie detrás.
- **Olvidado**: los lugares y los objetos.
- **Despierto**: alguien más. No aparece nunca. Solo existe lo que ha dejado escrito.

## Lo escrito (`src/messages/`, `src/config/messages.ts`)

Frases cortas a mano, fuera del paso. No explican nada, no dicen quién las ha escrito.

| Cómo se lee | Dónde |
|---|---|
| Con la linterna (ahora no está en el juego) | Lo guardado: tres sitios del pasillo y dos del instituto |
| Con el espejo, de espaldas (también con la cámara y los prismáticos, que ahora no están) | En la casa, del revés para que el espejo las ponga del derecho: pasillo, escalera del sótano, dormitorio, baño y fachada. En el laboratorio, el cuarto del ♠, encima de la puerta. En lo guardado: un marco vacío, el final del pasillo y el salón de actos |
| A simple vista | Sótano: una raya por cada partida empezada, y una frase junto a la puerta azul. Prado: detrás del cartel. Laboratorio: el cuarto del ♦ y el final de la salida. Las demás, en lo guardado |

- Algunas dicen otra cosa cuando se han leído y se ha dejado el lugar más de un minuto. Nunca cambian con el jugador cerca. En la partida siguiente ya dicen lo segundo.
- El borrador las quita. Al rato, donde estaban, hay una respuesta. Si se borra también, no vuelve.
- `Messages` proyecta cada una sobre la pared con rayos. `check:play --only=messages` comprueba que todas caen enteras en una pared y que solo se leen con lo que toca.

Para añadir una: su texto en `strings.ts` y su línea en `MESSAGES`.

## La presencia de más (`src/entities/second/`)

No tiene cuerpo. Es una sombra que repite los movimientos del jugador con retraso.

## Herramientas (`src/tools/`)

De momento solo se encuentra el espejo, por encargo del autor (2026-12-25): las demás no tenían todavía para qué servir. Siguen enteras en el código, con sus modelos y sus comprobaciones. Para devolver una al juego basta añadirla a `IN_PLAY` (`src/tools/catalogue.ts`); los sitios de la tabla son los que tendría. Sin la caja de música no se contrae `melody`, y sin el borrador no se borra nada de lo escrito.

Ninguna hace daño a nadie. Cada una está siempre en el mismo sitio en la primera partida; en las siguientes puede estar en otro.

| Herramienta | Dónde, la primera vez | Para qué sirve |
|---|---|---|
| Linterna | Casa, cocina | Alumbra; revela dibujos y frases en algunas paredes |
| Prismáticos | Casa, salón | Acercan, y dejan ver lo que a simple vista no está |
| Cámara | Casa, dormitorio (arriba) | Foto que se revela en la mano y queda guardada. Capta lo que no se ve |
| Radio | Casa, cocina | Capta el otro mundo |
| Caja de música | Casa, arcón del dormitorio (arriba) | Suena 15 s, y su melodía se extiende |
| Espejo | Casa, baño (arriba) | Muestra lo que hay detrás, lo que se ha escrito para él y, frente a otro espejo, algo más |
| Borrador | Un banco del pasillo guardado: hoy no se puede encontrar | Tres usos. Quita algo escrito, o corta lo que esté pasando |

## El instituto

Está solo, en un campo seco que se repite, bajo el mismo cielo blanco del bosque. Al entrar no se ve a nadie.

- En el bosque hay un paso por debajo de un terraplén, con una reja. Mientras quede alguien en el bosque está cerrada. Después se abre, y nunca a la vista.
- Desde entonces suena a lo lejos el timbre de un instituto: primero dentro del paso, y al salir, en el edificio. Se calla cuando alguien entra. No hay más señal que esa.
- Quien se aleja del edificio por el campo acaba llegando a él (`SPAN` en `school/grounds.ts`).
- La puerta principal se abre. Por donde se entraba antes hay una pared de ladrillo y tablas.
- De todas las lámparas, solo da luz la del escenario.
- Tiene un piso de arriba, con dos escaleras: dos pasillos que dan al patio, un almacén de sillas y una sala de costura.

### El hilo

Encargo del autor (2026-12-27): tiene que saberse o sentirse qué hay que hacer, adónde ir y cómo se vence a los tres, y su aparición tiene que tener sentido. Se hace sin flechas ni objetivos, con lo que dejó quien pasó antes (`school/Thread.ts`, los dibujos en `needlework.ts`, números en `CONFIG.thread`).

- **Un hilo rojo va por el suelo desde la puerta principal.** De vez en cuando alguien tira de él y el tirón corre hacia donde lleva.
- Lleva, uno detrás de otro, a tres bordados en su bastidor: un ojo en el aula, una oreja en el comedor y una boca en la sala de costura, arriba. Es lo que le falta a cada uno de los tres. Al coger uno se ve de cerca, lo andado se recoge y el tramo siguiente sale corriendo por el suelo.
- **Antes de coger nada no hay nadie.** Con el ojo viene el que ve; con la oreja, el que oye, y el anterior se va cuando nadie lo mira; con la boca, el que habla, y después pueden estar los tres. Cada uno viene a por lo suyo.
- Junto a cada bordado hay una frase que dice cómo es ese y cómo tratarlo.
- Con los tres, el hilo sube al escenario y acaba en la silla encendida. **Sin los tres, quien se sienta solo recibe el aplauso.**
- Cómo se les vence se dice tres veces: en cuatro dibujos del vestíbulo, a los lados de la vitrina, que se ven al entrar (los tres, alguien sentado bajo la luz, uno con tres cabezas, un dedo y una silla que vuelve); en el frente del escenario; y ellos mismos, ya juntos, repiten lo que dijo el bufón. Lo repiten otra vez cada dos golpes que reciba el jugador.
- Cuando ya no están, el hilo va del escenario a donde dormía alguien.
- Lo cogido se guarda y no se pierde al caer.

### Los tres

Encargo del autor (2026-12-27): alguien de tres cabezas. **No es ninguno de los que estuvieron en el laboratorio.** Una solo ve, otra solo oye y otra solo habla y ríe. Lo demás se eligió al hacerlo: a ninguno lo terminó nadie, y se han cosido entre sí. No se explica, y sus nombres no salen nunca.

Casi todo el tiempo son tres cuerpos, cada uno por su lado (`src/entities/trio/Trio.ts`, números en `CONFIG.trio`). Con cada uno hay que portarse de otra manera. A ninguno se le vence por separado: con el golpe de cerca solo se echa atrás un momento.

| Quién | Qué hace | Cómo se libra uno |
|---|---|---|
| El que ve | La primera vez está quieto al otro lado del patio, tras el cristal. Si ve a alguien lo señala, corre y pega | Quitarse de su vista. No oye nada |
| El que oye | Va a tientas. Acude a los ruidos y, si no está seguro, pega la cara a la del jugador | Quedarse quieto, o andar agachado. No ve nada |
| El que habla | Repite, cambiadas, frases que se oyeron en otros sitios, y así llama al que oye. Si alguien se acerca, vuelve la cabeza, ríe y deja de estar | No hace daño por sí mismo |

- Sin contar eso, dos cosas más: desde arriba se ven dos en el patio, y al volver a mirar hay uno; y alguien dice «Zen?» a la espalda del jugador, como mucho dos veces.
- Cada uno sale cuando alguien tiene su bordado. En el vestíbulo y fuera no entran nunca.
- **Se juntan** cuando alguien con los tres bordados se sienta en la silla del escenario hasta que le aplauden. Entran los tres por la puerta, se apaga la lámpara y, al encenderse, son uno.
- Ese lanza sillas, que se le pueden devolver con el dedo, y pega de cerca, que no. El golpe de cerca del jugador resbala, salvo justo después de devolverle una silla o de que falle: entonces cuenta como otra, una vez. Cada dos que recibe, una cabeza deja de servir y se va la luz: primero ya no ve y tira a lo que oye; después tampoco oye, y tira a bulto. A las seis se sienta, vuelve a levantar las tres cabezas y, cuando nadie mira, ya no está. Suena el timbre entero.
- Si el jugador se va del salón, vuelven a ser tres, y conserva las cabezas que ha perdido. Si al jugador se le acaba la vida, despierta en el vestíbulo sin perder lo que llevaba.
- Con «Evitar momentos visuales intensos» se acercan menos, no se hace la oscuridad del todo, no aparece nadie pegado al jugador ni a su espalda.

### Alguien pasó por aquí

Elegido por el autor (2026-12-27): antes que el jugador hubo alguien más, que se escondió de los tres. **Nunca se le ve ni se dice quién es**, y tampoco lo sabe el protagonista. Está en `school/Trail.ts`, con los sitios en `hides.ts` y los números en `CONFIG.hiding`.

- Hay cinco armarios con un ♥ de tiza, y huellas descalzas que van hacia ellos y no vuelven. En ellos se puede entrar («Esconderse»). Por dentro hay algo escrito, distinto en cada uno.
- **Dentro nadie ve, oye ni huele al jugador.** Al rato viene uno de los tres, se agacha y mira por las rendijas; después se va. No pasa nada si uno se queda. Si se sale con él delante, sí.
- Si el que ve lo está persiguiendo y ve en qué armario se mete, abre y lo saca. Un armario no sirve para huir de él en el último momento.
- El que habla repite también frases de quien se escondía.
- Arriba, en el almacén de sillas, tras cuatro impermeables, está donde dormía: una manta, una lámpara encendida, unos zapatos. A veces se oye a alguien tararear desde allí, y se calla en cuanto el jugador se acerca. Nunca hay nadie.
- Cuando ya no quedan los tres, la lámpara está apagada, hay una frase más en la pared y unas huellas salen por la puerta principal. La manta sigue caliente.
- Quien no encuentre nada de esto puede acabar el instituto igual. El hilo rojo, en cambio, es suyo también, y ese sí se sigue.
- Con «Evitar momentos visuales intensos» los que se asoman se quedan más lejos y el que saca al jugador va más despacio.

### Lo que cambia solo

Nada de esto lo decide el director: depende de lo que haga el jugador, y nunca pasa a la vista (`SchoolZone.attend`).

- En la galería hay doce abrigos iguales. Cada media vuelta falta uno. Siempre queda alguno.
- En el salón de actos, quien se sienta en la silla del escenario recibe un aplauso que se corta al levantarse. Mientras los tres sigan ahí y se tengan los tres bordados, los trae. Cuando ya no están, desde la galería, las sillas del público dan la espalda al escenario.
- Quien ha pasado bastante por el prado encuentra hierba dentro, junto a la puerta del patio.
