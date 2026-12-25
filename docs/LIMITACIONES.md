# Limitaciones conocidas 

- **Rendimiento en dispositivos reales.** Medido solo en una RTX 3060 Ti, en calidad alta a 1920×1080: unos 3 ms por fotograma en el prado. En la misma tarjeta, a 925×792 y calidad alta: 2,2 ms en el prado con la casa, 1 ms en el pasillo tras la puerta azul, y 3,5 ms el fotograma en que se pasa de un mundo a otro. No se ha medido en móviles ni en gráficas integradas. Con los objetos hechos en Blender hay más del doble de triángulos que cuando se hicieron esas medidas (pasillo y aula, unos 350.000; instituto, unos 770.000 en total, aunque solo se dibuja lo que se puede ver), y no se ha vuelto a medir. El juego baja la resolución solo si va lento, y hay tres calidades.
- **Casa de dos pisos.** El segundo piso se hizo después de esas medidas. No se ha vuelto a medir. La casita del patio del instituto sigue teniendo un solo piso.
- **Paisaje de las ventanas.** Lo que se ve por las ventanas del pasillo y del instituto son imágenes a distintas distancias, no un terreno por el que se pueda andar. Es el mismo a los dos lados del edificio. En pantallas táctiles lleva la mitad de filas de hierba. No se ha medido su coste en un móvil real.
- **Sonido.** Está comprobado que ningún sonido sale roto, mudo o saturado, y que cada uno se lanza cuando debe. Cómo suena de verdad lo tiene que juzgar una persona.
- **iPhone.** Safari no permite pantalla completa en páginas; la opción no aparece. No se ha probado en un iPhone real.
- **Descarga.** Comprimido: unos 6 MB al empezar, de los que 1,7 son el motor de físicas y 1 el cuerpo del jugador, que llega con el título ya en pantalla. Durante el título se descargan también el pasillo tras la puerta azul (1,5 MB) y el instituto (4 MB). Si el instituto no ha llegado cuando suena el timbre, las puertas del final se abren en cuanto llega; sin conexión siguen cerradas.
- **Mundos.** Existen The Hills, el pasillo tras la puerta azul con su aula, y el instituto. La entrada principal del instituto está encadenada: detrás no hay nada todavía. Los demás de [UNIVERSO](UNIVERSO.md) no están empezados.
- **Instituto.** La hierba del patio no se mueve con el viento, y el jugador no proyecta sombra en ella.
- **Manos.** Sujetan las siete herramientas, pero los dedos no se mueven al usarlas: no aprietan el botón ni dan cuerda. Al abrir una puerta con algo en la mano, el brazo no se estira.
- **Pies en cuesta.** El cuerpo sigue la altura del suelo bajo el jugador, no la de cada pie: en una ladera, uno puede quedar algo hundido en la hierba.
- **La voz.** Se ha comprobado con reconocimiento de voz y midiendo el volumen, pero nadie la ha escuchado dentro del juego. En los espejos la boca no se mueve al hablar.
- **Lo escrito.** Está siempre en inglés. En calidad baja la imagen de los televisores es pequeña y cuesta más leer en ella.
- **Segundo mundo sin conexión.** Se descarga durante el título. Si no llega, la llave no abre la puerta del sótano; se vuelve a intentar cada vez que se prueba.
- **Memoria entre partidas.** Influye en qué ocurre, en dónde están las herramientas y en la contaminación. Los recorridos se guardan, pero todavía no aparecen en el juego.
- **Sombras.** En calidad baja las hay, pero solo cerca del jugador.
- **Ctrl+W.** Un navegador en ventana no deja que una página use esa combinación. En pantalla completa, Chrome y Edge sí la ceden al juego, y Ctrl sirve para agacharse. En ventana, y siempre en Firefox y Safari, se usa C, y si se pulsa Ctrl+W jugando el navegador pregunta antes de cerrar.
- **Doble reflejo del baño.** Con el espejo de mano en alto y el del baño detrás, la habitación se dibuja dos veces más, un fotograma sí y otro no. No se ha medido en un móvil real.
- **El espejo cambiado.** Solo puede absorber lo que está en la lista de cada zona, no cualquier cosa que se vea en él. Lo lanzado no abre puertas ni rompe nada, y no se guarda al salir. El sonido de la escena y del disparo se ha medido, no se ha escuchado.
