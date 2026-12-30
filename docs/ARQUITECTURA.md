# Arquitectura

`Game` (`src/core/Game.ts`) crea cada sistema una vez, lleva el bucle y cambia entre título, despertar, juego, lectura, escena y pausa. No contiene reglas de ningún sistema.

| Carpeta | Se encarga de |
|---|---|
| `core` | Bucle, `EventBus`, azar con semilla, `observer` (qué ve el jugador), herramientas de depuración |
| `config` | Ajustes del jugador, calidades gráficas, valores de equilibrio, textos |
| `rendering` | Contexto WebGL, materiales, cielo, sol y sombras |
| `physics` | Rapier: mallas fijas, puertas y cápsula del jugador |
| `player` | Movimiento, cámara, secuencia inicial y el cuerpo del jugador |
| `world` | Zonas. `hills/` contiene el terreno, la hierba, los objetos y la vivienda; `lab/`, el laboratorio, y `forest/`, el bosque; `school/`, el instituto y el campo que tiene alrededor; `corridor/`, el pasillo, guardado; `passage` y `underpass`, el paso por el que se va de uno a otro; `WayOn`, la puerta azul, su llave y el paso que hay detrás |
| `entities` | Contrato `Entity`, su gestor y cada presencia en su carpeta |
| `power` | Lo que el protagonista hace con el índice: cuándo está en alto (`Power`) y los naipes que salen de él (`Wheel`). También corta: pregunta a la zona quién está cerca (`Zone.reachable()`, interfaz `Near`) y cada cual decide si le hace algo |
| `tools` | Las siete herramientas (solo el espejo está en el juego, ver `IN_PLAY`): dónde están, cuál se lleva en la mano y qué hace cada una |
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
- `Arm` (`player/arm.ts`) coloca un brazo entero, del hombro a los dedos, donde haga falta su mano. Cómo se agarra cada herramienta está en `GRIPS` (`tools/catalogue.ts`), en el espacio de la herramienta: dónde toca la palma, hacia dónde mira y cuánto se doblan los dedos. Los ángulos de cada dedo no se escriben a mano: los calcula `tools/grips`, que cierra la mano real alrededor del modelo real hasta que la piel lo toca.
- Las manos doblan por donde dobla una mano: cada nudillo está a la altura del hueso, dentro de la palma, y no en la membrana entre los dedos; el pulgar gira desde su base, junto a la muñeca. El eje de cada articulación va escrito en el propio `zen.glb` (`extras` de cada hueso: `hinge`, `swing`, `fingers`, `palm`) y `Arm` lo lee de ahí. La última falange se dobla siempre con la del medio, y `tests/hands.test.ts` vigila que ningún agarre pida algo que una mano no pueda hacer.
- Con algo en la mano hay dos brazos derechos: uno suelto, que se dibuja con la herramienta por delante de todo y es el que ve el jugador, y el del cuerpo, que en ese momento solo ven los espejos, con una copia de lo que sujeta. El izquierdo suelto solo sale para la foto de la cámara.
- `Reflection` dibuja el espejo del baño, solo con alguien delante. Lo que se dibuja en un cuadro se compila aparte de lo que va a la pantalla: `warm` lo hace al cargar, para que acercarse por primera vez no pare el juego. En los espejos, lo que se lleva va a la mano y no al revés: si el brazo no llega, `Body.carry` lo acerca. El de mano es un espejo plano (`tools/uses/behind.ts`): dibuja lo que vería el ojo del jugador reflejado al otro lado del cristal, por una ventana de su tamaño exacto. Si en él cae el cristal del baño (`Twice`), `Reflection.lend` lo vuelve a dibujar para él, con lo que solo existe ahí.
- La vida (`src/player/Life.ts`, números en `config/life.ts`) es una fracción de 0 a 1 que `Hud.setLife` pinta como cinco naipes. Todo golpe pasa por `Game.hurt(parte, desde)`; si se acaba, `Game.again()` devuelve al punto de aparición de esa zona.
- `Lesson` (`src/cinema/`) es la segunda escena del bufón. `Game.turn()` la empieza en `LAST` (`lab/layout.ts`), da igual cómo sea el sitio porque no se ve, y al acabar `Game.learn(true)` deja cortar; se guarda en `changes.cut`. A una partida que ya estuviera en el bosque o en el instituto sin haberla visto le sale allí mismo (`late`).
- `Body.ink` (tres valores, de 0 a 1) pinta en el dorso de la mano derecha la marca del nudillo, el dibujo del centro y lo que trepa por el índice (`src/rendering/handInk.ts`); sitios y tamaños, en `HAND`. Lo llevan el cuerpo y la mano que se ve en primera persona. `Toolbox.bare` levanta esa mano sin nada en ella.
- `zen.glb` llega mientras se ve el título. Si no llega, se juega igual, con la sombra sencilla de antes.
- La cara de Zen tiene 32 formas en el modelo. `src/config/faces.ts` dice cuánto de cada una lleva cada expresión, `src/player/mood.ts` elige cuál toca (golpe, poder, cansancio, hablar, mirarse en un espejo) y la escena del bufón pone las suyas (`GIFT.feels`). Solo se ve en espejos. Las animaciones del cuerpo no mueven la cara: `Body` les quita esas pistas.
- `zen-trial.glb` es el mismo cuerpo con otra ropa, para que el autor compare. Se elige en Ajustes, en «Ropa», y se cambia sin reiniciar: `Body.add` pone sus mallas sobre los mismos huesos y `Body.wear` enseña unas u otras. Solo se descarga la primera vez que se elige. Cuando el autor elija, se queda uno de los dos. Los dos llevan el cuello 3 cm más corto que el modelo original: se consigue bajando el hueso `Cabeza`, sin tocar la malla.

`check:play --only=body` mide que los pies no patinen. `npm run shots -- zen_run` lo enseña desde fuera.

## La voz y los subtítulos

`Speech` (`src/voice/`) dice cada frase de `config/voice.ts` una vez por partida y nunca dos a la vez. `Game` decide cuándo. Si un audio no llega, queda su subtítulo. Las bocas no siguen el volumen: `config/lips.ts` guarda, para cada grabación, qué forma hace la boca con cada sonido y cuándo, y entre palabras está cerrada. Si se cambia una grabación hay que rehacer su lista. La cara de Zen tiene malla propia en la boca y los párpados, con esas formas (`abre`, `ancha`, `redonda`, `muerde`, `junta`, `pena`, `parpadeo`, `abiertos`) y las del iris (`pequeno`, `lado`, `alto`); las mueve `Body.face`. Las frases marcadas con `him` no son del protagonista: suenan desde donde está quien las dice (`Speech.him`), y `Speech.mouth` le mueve la boca. Con otro idioma elegido, lo escrito en las paredes también se subtitula al leerlo; lo escrito sigue en inglés.

## El mundo

- `HeightField` guarda una altura por metro en 2048 × 2048 m y **se repite**: quien camina siempre recto vuelve al mismo sitio. Al cruzar el borde se desplaza al jugador y a las entidades; el salto no se ve.
- `TerrainView` dibuja seis rejillas concéntricas, cada una el doble de gruesa. `TerrainCollider` usa los mismos triángulos alrededor del jugador.
- `GrassField` coloca la hierba en la GPU leyendo las alturas de una textura.
- La casa no es otro nivel: está en el prado, a escala real, con su sótano debajo. El terreno tiene un hueco solo donde ella lo tapa. `hills/houseSite.ts` es la única definición de sus medidas; la usan el juego, las pruebas y las herramientas de modelado.
- Tiene dos pisos. Abajo, salón, cocina, pasillo, estudio y el pie de la escalera; arriba, rellano, dormitorio, baño y una sala larga casi vacía. `roomAt` tiene en cuenta la altura: el dormitorio y el baño están justo encima del estudio y del pie de la escalera. La escalera que sube pasa por encima de la del sótano; se pisa una rampa (`climbHeight`) y los peldaños solo se ven. `House.updateView` dibuja los muebles de arriba solo cuando pueden verse.
- `PlayerController` comprueba con una bola lo que hay bajo los pies: en rampas así de empinadas, el controlador de Rapier a veces cree que no hay suelo.
- En The Hills solo están la casa, la carta y las pocas cosas de `hills/hints/`. `check:play --only=empty` comprueba que no haya nada más. `hints/layout.ts` dice dónde va cada una y `config/hills.ts` guarda sus números.
- `Horizon` es lo que está más allá de la última colina. Va con la cámara, como el cielo, así que no se acerca nunca. `Posts` repite la línea de postes con el mundo, para que no se vea dónde acaba.

### Puertas

Se abren en los dos sentidos, siempre alejándose de quien la abre (`Door.away`). `Door.state` guarda hacia qué lado quedó. `Door.lock` la mantiene cerrada y decide qué se ofrece mientras tanto.

Una puerta abierta del todo descansa en un hueco de la pared hecho a su medida (`swept` en `tools/models/sdf.ts`), o gira sobre la esquina de la hoja si va en un marco (`leaf` en `Door`), y deja de estorbar al paso. `check:play --only=doors` mide que ninguna atraviese nada, en los dos sentidos.

### La puerta azul y el laboratorio

Se abre con su llave y da a una escalera que baja. Abajo está el laboratorio (`world/lab/`), 400 m por debajo y en otras coordenadas: observación, un pasillo hundido a la mitad y, al fondo, dos puertas que solo se abren cuando está hecho lo de abajo y lo de arriba (`LabZone.open`). El hundimiento se rodea por la sala donde los pesaban y medían (`ward`), la pasarela de un pozo (`gallery`, `pit`) y un archivo (`archive`). Al fondo del pozo, 5 m más abajo, hay una puerta a donde estudiaban (`Study`, `class`), una antesala (`ring`) y, bajando más, la nave del aro roto (`core`). Tras el pasillo de arriba, un campo de entrenamiento (`field`). Y desde ahí sigue la mitad de abajo, el triple de grande (`Search`): una nave con una aguja colgada (`nave`), el motor (`plant`), una balsa (`tank`), los archivadores (`stacks`), la mesa con las colinas (`map`), la sala donde no se oye nada (`hush`), las rejas (`lock`), la de las cartas (`test`) y la quinta celda (`fifth`). Cada una de esas salas solo se dibuja si se ve desde donde se está (`WINGS` en `LabZone`).

- `lab/layout.ts` es la única definición de su planta. `lab.glb` se pide mientras se ve el título; hasta que llega, la puerta no se abre y la llave no se gasta.
- La mitad de abajo va en otro modelo, `search.glb` (`tools/models/search.ts`, piezas en `tools/blender/search.py` y `search_rooms.py`), y se pide a la vez. Tiene su propia luz (`LabZone.low`): los tubos no dan nada hasta que hay motor.
- `Search` guarda por separado cada cosa hecha (`lab:fuel`, `power`, `water`, `clubs`, `hearts`, `deal`). Una partida de antes con la salida ya abierta la conserva.
- Detrás de la quinta celda, `Trial`, en un cuarto modelo, `trial.glb` (`tools/models/trial.ts`, piezas en `tools/blender/trial.py`), con su luz (`LabZone.tried`: focos en `outside`, lo que hay tras el cristal en `beyond`). Guarda `lab:trial`, `drop`, `long` y `stood`. El pasillo que se repite devuelve al jugador cuatro metros atrás con `Zone.wrap`, como el campo del instituto, y el final se mueve con él: por eso no se nota.
- El aro, las rejas, el campo y el estudio van en un quinto modelo, `rift.glb` (`tools/models/rift.ts`, piezas en `tools/blender/rift.py`), con su luz (`LabZone.riven`). `Rift` guarda `lab:rift` y `lab:lock`; `Field`, `lab:field`. La clase es la única sala que queda debajo de otras (la enfermería y el archivo): `areaAt` y `between` preguntan la altura para distinguirlas, y sin altura contestan la de arriba. Quien aparezca entre dos rejas cerradas, también al cargar una partida, empieza ahí la cuenta, así que nadie se queda encerrado. El remolino del aro es un shader (`rendering/riftMaterial.ts`), y lo que flota está en `floats.ts`.
- Paredes, suelos, telas y hojas del laboratorio llevan dibujos calculados en Blender (`tools/blender/skins.py`, empaquetados por `skins_pack.py` en `public/textures/lab/`), que `rendering/skins.ts` da al material. Cómo se cuelga cada puerta de donde vivían, y hasta dónde se abre a cada lado, está en `HUNG` (`layout.ts`).
- Donde vivían los cuatro (`Home`) está a la espalda de `ward`, en otro modelo, `home.glb` (`tools/models/home.ts`, piezas en `tools/blender/home.py` y `park.py`) y con su luz (`LabZone.lived`): `mess`, `kitchen`, `lane`, `laundry` y `larder` al nivel del pasillo, y 2,16 m más abajo (`HOLLOW`) el parque (`play`) y lo que da a él: los cuatro cuartos (sus nombres son los palos), `bath`, `behind` y `garden`. Está hundido porque el bosque pasa por encima. `floorOf` da el suelo de cada sitio; lo que se usa en `Home` se coloca siempre contando desde ahí. `Yard` es lo que hay en el parque para jugar (columpios, toboganes, balancín, tiovivo), `Lid` las puertas de los armarios y `Tap` los grifos. Un asiento puede acabarse solo (`Station.over`): así se sale de un tobogán. Lo que se lleva en la mano sigue a la cámara sin física. `noughts.ts` es el tres en raya, aparte y con sus pruebas. Se guarda dónde está cada cosa (`lab:own:*`), las puertas, los armarios, la persiana, la pizarra y el sol.
- Quien se dejó la partida dentro de una de las celdas de antes, donde ahora hay pared, sigue en el pasillo (`LabZone.stands`).
- `check:play --only=labhome,labplay,labpark,labkitchen,labhomewalls` recorre andando donde vivían, usa cada cosa y corre contra las paredes. Sus capturas son `npm run shots -- lab_yard lab_kitchen` y las demás `lab_*`; de dos en dos o de tres en tres, porque con más el mundo sale negro.
- `inSight` mira en un plano de cuadros de 10 cm que se dibuja una vez.
- `check:play --only=lab,labkeep,labdeep,labwalls,labengine,labtank,labhush,labfifth,labtrial,labfar,slow` lo recorre, lo guarda y corre contra todas sus paredes. `npm run shots -- far_nave_on far_tank_in` y las demás `far_*` y `own_*` son sus capturas.

### El bosque

Las puertas del fondo dan a dos tramos de escalera (`CLIMB`) que suben a un bosque a plena luz (`world/forest/`). La escalera existe en los dos mundos, así que `Game.crossStairs` cambia de uno a otro por el medio sin mover al jugador, y `Game.beside` dibuja cada uno desde el otro mientras se puede ver. Si el bosque no ha llegado, las puertas no se abren.

- `forest/layout.ts` es la única definición: qué clase de bosque hay en cada punto (`woodAt`), cada árbol (`tree`), las lomas (`swell`), los doce sitios distintos (`PLACES`), los rayos que llevan de uno a otro (`TRAIL`), el hueco de la escalera y `inSight`, que dice si entre dos puntos hay un tronco. **Se repite** cada 384 m (`SPAN`). Los árboles se reparten por turnos: los robles primero, y nadie crece demasiado cerca de otro. `KINDS` dice de qué tamaños puede ser cada clase.
- Todo se construye al llegar, poco a poco y sin fichero de modelo: árboles y plantas en `growth.ts`, los sitios en `places.ts`. Cada árbol tiene tres versiones según lo cerca que esté; hasta dónde llega cada una está en `QUALITY`, y se puede cambiar jugando. Lo pequeño (hierba, helechos, setas, piedras) lo reparte `ForestZone.sow`, y cada trozo de 4 m se calcula una sola vez (`scatter`).
- **Nada aparece a la vista.** Cada árbol está puesto a la vez en todas las versiones a las que puede llegar antes del siguiente trozo, y es el material el que elige por la distancia de verdad (`Band`). Lo que le falta a una versión lejana ya había adelgazado hasta nada antes de llegar a ella (`UNTIL`); las copas se cruzan; lo pequeño mengua cada uno desde una distancia distinta (`Far`), y la niebla es del color del cielo que hay detrás y lo tapa todo antes del borde.
- Las ramas finas son cintas que miran siempre a la cámara (`ribbon`): un tercio de los triángulos de un tubo y la misma silueta. No dan sombra.
- **Solo se dibuja lo que se ve.** `Many.sift` deja fuera lo que no está en pantalla, menos lo que puede dar sombra; se repasa al girar o andar un poco. El suelo va en piezas. Se dibuja de cerca a lejos, y el cielo lo último, solo donde no hay nada. El ruido de los materiales se lee de una textura pequeña en vez de calcularse en cada punto.
- El suelo se pisa y se dibuja con los mismos triángulos, uno cada 4 m. Los sitios especiales están siempre en la copia más cercana del bosque (`Places.settle`).
- Solo tienen colisión los troncos de alrededor (`CONFIG.forest`), que se mueven con el jugador.
- `Hidden` son los cuatro rayos que otros apagaron y escondieron, y todo lo que hay que hacer para llegar a ellos; sus objetos se modelan en Blender (`wood.glb`; `Made` los saca por su nombre), en `pieces.ts` solo queda lo que se amolda al suelo o a un tronco, y los dibujos y las marcas de tiza en `rendering/crayon.ts`. Las marcas de los troncos salen de `blazes(palo)`, que elige árboles a la vista uno de otro, y se amoldan a la corteza con `drape`. `Trail` se queda en la piedra del centro (`HUB`) hasta que `Hidden.done`. `Places.point` da puntos que siguen al sitio cuando el bosque se repite.
- El agujero (`PLACES.hole`) deja fuera 16 cuadros del suelo (`noGround`) y pone en su lugar un borde propio. `floorHeight` dice allí 95 m menos, para que nadie sea devuelto arriba mientras cae.
- La habitación de la fachada (`Hidden.indoors`) solo existe si se la ve de frente o se ha entrado por la puerta; si no, ni se dibuja ni se choca con ella.
- `Trail` enciende y apaga los rayos; `ember` y `ash` (`forestMaterial.ts`) dicen a todos los materiales dónde arde algo y dónde está ya quemado. Mientras el sol no se ha levantado, `ForestZone.led` le dice a `Stalker` de dónde viene la luz y cuánta queda.
- La luz no viene del cielo. `Stalker.light` dice de dónde y cuánta, y `SunLight.aim` orienta con ella las sombras. En el cielo no hay sol (`sky.hang`) mientras él esté. `Stalker.air` es de qué color deja el cielo, el aire y la luz que rebota (`SkyDome.stain`). `Stalker.night` es cuánto hay de noche: apaga además la luz del cielo, el hormigón de la escalera (`gloom`) y lo que Zen lleva en la mano. Entonces la única luz es `ember`, que está donde esté el rayo o la cara.
- Las tres fases son una tabla, `CONFIG.stalker.phases`, y todo se acerca poco a poco a lo que toca. La cara quemada (`worn.webp`) es la misma pintura punto por punto, así que el material mezcla las dos (`createSunSkin`, `Worn`). La boca y la cabeza se mueven encima de la animación (`Stalker.pose`); la boca, con `Speech.his`.
- `check:play --only=wood,woodplaces,woodtrail,woodfight,woodhurt` lo recorre y lo juega. `npm run shots -- wood_elder` y las demás `wood_*` lo enseñan.

### El instituto, solo

El modelo es el del instituto guardado, más abajo, con otro aspecto y otra entrada. `SchoolZone.prepare(true)` lo trae **seco**: se pide cuando se ha vencido a quien hay en el bosque, y hasta entonces no se descarga. En una misma carga de la página está de una manera o de la otra, nunca de las dos.

- **El paso.** `world/passage.ts` son sus medidas y `underpass.ts` lo construye. Existe en los dos mundos, girado media vuelta, y desde su mitad no se ve ninguno de los extremos: ahí `Game.crossBank` cambia uno por otro conservando velocidad y mirada. En el bosque es un sitio más (`PLACES.way`).
- **El campo.** `school/grounds.ts` es la única definición: alturas (`plain`), carretera, patio de entrada, árboles, postes y la salida. Se repite cada 440 m (`SPAN`), y a esa distancia no se ve el edificio (`REACH`). El suelo se pisa y se dibuja con los mismos triángulos.
- **El edificio por fuera.** `school/facade.ts`, hecho al vuelo con `Cast`; el material es `createFacade`. `Outdoors` lo junta todo.
- **Por dentro.** `corridorMaterial` tiene `YEARS`: desconchones, grietas, polvo y hojas, solo si `SchoolLighting.dry`. Los nodos `strewn` y `main_*` de `school.glb` son las cosas tiradas y las puertas que se abren.
- **Lo que no se ve no se dibuja** (`SchoolZone.updateView`): una sala, solo si su puerta está en la imagen; desde una sala con una sola puerta, el resto, solo si se mira hacia ella. De lejos, las ventanas del aula y la puerta principal son láminas (`buildShut`) que se vuelven transparentes al acercarse, y detrás no hay nada hasta entonces.
- **Manchas, grietas y desconchones** salen de una textura que se calcula una vez en la tarjeta (`rendering/worn.ts`), no de ruido en cada punto. Si la tarjeta lo pierde todo, se vuelve a calcular. Lo que se mira dentro de un `if` tiene que valer cero donde el `if` empieza.
- **Matas.** Llegan hasta donde ya no se distinguen (`QUALITY.plain`) y menguan antes de acabarse, así que ninguna sale de golpe. Cada una se calcula la primera vez que hace falta y se guarda.
- **Carga, de todos los mundos.** Los modelos se descomprimen aparte (`MeshoptDecoder.useWorkers`). `Renderer.stock` da las formas a la tarjeta poco a poco y `Renderer.warmAll` prepara un material en cada fotograma.
- **Dos pisos.** `layout.ts` tiene los dos: `areaAt`, `floorOf` e `inSight` piden también la altura. Desde el patio y desde abajo se ve el de arriba; sus salas solo se dibujan desde él.
- **Los tres.** `entities/trio/Trio.ts` es lo que hacen y `Body.ts` el cuerpo, el mismo modelo para uno o para tres cabezas. Van por `school/paths.ts`: puntos unidos si entre ellos no hay pared, cristal ni muebles. Solo se dibuja a quien tiene una línea de vista hasta el jugador. `CONFIG.trio` tiene los números. El instituto les da suelo, luz y oscuridad (`Stage`), y ellos no saben nada más de él. Si `trio.glb` no llega, el instituto está vacío y funciona.
- **El hilo.** `Thread` tiene cinco tramos, calculados al construir el instituto con `route()` de `paths.ts`, así que nunca cruza una pared ni un mueble. Cada uno es una sola malla; el material descarta lo que está fuera de `uFrom` y `uTo`, y con eso se desenrolla y se recoge. `Thread.pieces` es lo que lleva el jugador. `SchoolZone.attend` se lo dice a `Trio.wanted`, que decide quién puede estar (`about`). `Trio` no sabe nada del hilo.
- **De cerca.** `Trio.reachable()` dice a quién se llega con la mano y qué le hace (`world/Near.ts`).
- **Levantarse.** `interactions/wayOut.ts` busca, al dejar cualquier asiento o armario, el sitio libre más cercano desde el que se pueda seguir andando. Lo comprueba `check:play -- --only=leaving` en todos los asientos de los mundos.
- **Los armarios.** Cada uno es una `Station` con `within`: el cuerpo del jugador no se dibuja y salir tiene su propio nombre (`leave`). `Trail` da a `Trio` un `Shelter` (ojos, pies y sitio ante la puerta) y no sabe nada de ellos; `Trio.hides` se entera de quién lo ha visto entrar. `hides.ts` son solo datos: los usan el juego y `tools/models/school.ts`, que hace los muebles. Lo leído se guarda en `school:trail`.
- `check:play --only=dry,dryresume,upstairs,hiding,three,one` lo recorre. `npm run shots -- dry_front` y las demás `dry_*` lo enseñan. Con `?debug`, `await alon.school()` lo trae.

### Lo de antes, guardado: el pasillo y el instituto como era

Lo que sigue está hecho y **el juego no lo enseña**. Nadie llama a `prepare()` del pasillo, ni al del instituto sin pedirlo seco. Con `?debug`, `await alon.beyond()` las trae y todo funciona como antes; así las siguen probando `check:play` (`below`, `corridor`, `room`, `school`...) y se podrán usar para el recuerdo que quiere el autor. Una partida guardada allí continúa delante de la puerta azul.

Tras la puerta azul del sótano, el pasillo de la casa sigue más de lo que cabe y acaba siendo el de un instituto. Vive 200 m por debajo, en otras coordenadas. `corridor/layout.ts` es la única definición de su planta: tramos, lámparas, puertas falsas y ventanas. La usan el juego, su material, las pruebas y las herramientas de modelado.

Se pasa andando por un recodo (`WayOn`): el primer tramo existe en los dos mundos, igual hasta la última sombra. En su mitad no se ve ninguno de los dos extremos, y ahí se cambia uno por otro conservando posición, velocidad y mirada.

- `gate.glb` (la puerta y el tramo doble) llega con la casa; `corridor.glb`, cuando se llama a `prepare()`, y no se libera. Si no ha llegado, no se cruza.
- La casa se convierte en instituto entre `TURNS.from` y `TURNS.to` metros andados: el material decide tira a tira del papel y baldosa a baldosa del suelo.
- Las lámparas a partir de `FIRST_OUT` se apagan detrás de quien avanza y se encienden si vuelve.
- `Classroom` es el aula abierta. Falta una silla, que está en el pasillo, junto a una ventana. Se lleva con las dos manos (`Toolbox.carry`), se deja donde sea y, en su pupitre, encaja y deja sentarse. Sentado y mirando al frente unos segundos, suena el timbre, los demás se levantan a la espalda y se abren las puertas del final. Hasta entonces solo ofrecen «Probar». Si se sale del pasillo sin haberla colocado, la silla vuelve a la ventana: no se puede perder.

### El instituto

- `school/layout.ts` es la única definición de su planta: vestíbulo, galería alrededor de un patio, aula, comedor y salón de actos. Está en las mismas coordenadas que el pasillo: se cruza por las puertas del final sin mover al jugador, y `Game.beside()` dibuja cada mundo desde el otro mientras se puede ver.
- Lo que hay dentro de una habitación solo se dibuja si se puede ver algo de su puerta (`into`, `intoRoom` en los `layout.ts`), y la galería va en cuatro piezas. Las paredes se dibujan siempre.
- `school.glb` se pide después de `corridor.glb`. Los dos van comprimidos con `EXT_meshopt_compression`.
- La luz indirecta está calculada, también la del cielo del patio. El sol directo lo calcula el material (`sunny`): por encima de los muros y a través de los cristales.
- `SchoolZone` guarda lo que cambia sin que se vea: abrigos que faltan, sillas del salón y si ya han aplaudido.
- La entrada principal está encadenada por dentro. Solo ofrece «Probar».

La llave está en el suelo, debajo de algo (`KEY_SPOTS`): en la primera partida, siempre bajo la cama; después, en cualquiera de los tres sitios. `check:play --only=below` hace el camino entero, ida y vuelta.

### Añadir una zona

1. Un `layout.ts` con su forma, y sus modelos en `tools/models/`.
2. Implementar `Zone` en `src/world/<zona>/`, con su carga.
3. Registrarla con `world.register(zona)` y unirla con un tramo que exista igual en los dos mundos, como hace `WayOn`.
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
