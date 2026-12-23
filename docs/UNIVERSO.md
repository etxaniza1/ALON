# Universo

Documento interno. **Nada de esto se le explica al jugador**: sirve para que lugares, entidades y acontecimientos sean coherentes.

## Base

ALON es el primer mundo que se hizo, y salió mal. Se abandonó sin deshacerlo, y está vacío: quedan los lugares, los objetos y alguna estatua. **En el juego no se nombra nunca a quien lo hizo**, ni con esa palabra ni con otra.

La carta dice `Population: 1`. El número cuenta solo a quien llegó a existir del todo. Quién es ese uno no se resuelve, y el jugador creerá que es él. Pendiente de que el autor decida la verdad interna.

## Fundamento

Todo lo que alguien imaginó y nunca llegó a existir acaba en el mismo sitio: programas cancelados antes de rodarse, personajes a medias, casas pensadas. Tres estados sostienen todo lo que ocurre en el juego:

- **Sin escribir.** Nunca se imaginó del todo. No tiene forma: sonidos, sombras, presencias.
- **Olvidado.** Tuvo identidad y se abandonó. Es casi todo lo que hay.
- **Despierto.** Tiene conciencia propia. Rarísimo, y altera lo que toca. No se ve nunca: solo lo que deja escrito ([TERROR](TERROR.md)). También creyó ser el único.

El jugador cree ser el único despierto. No lo es. De dónde viene **no se decide ni se insinúa como respuesta**.

Ley única: lo incompleto adquiere rasgos de aquello con lo que entra en contacto. De ahí las imitaciones.

## Contaminación (`src/contamination/`)

Al tocar un lugar o presenciar algo, un rastro empieza a extenderse a otros. Se guarda en el navegador, crece solo, en parte al azar, también entre partidas, y se aplica donde nadie mira. No tiene indicador de ningún tipo.

| Rastro | Se contrae | Se nota |
|---|---|---|
| `melody` | Hacer sonar la caja de música | Suena a lo lejos; desde el nivel 3, bajo el televisor de la casa |
| `chairs` | Bajar al sótano, donde hay una silla pequeña | Aparecen sillas pequeñas en The Burrows |
| `flowers` | Pisar la hierba de alrededor de la casa | Crecen flores en The Burrows |
| `applause` | Oír el programa o los aplausos | Aplausos lejanos en las colinas; desde el nivel 3, el televisor de la casa muestra una silla vacía ante un telón |
| `dolls` | Ver los muñecos vueltos | Se guarda; hoy no se nota en The Hills |

En el prado no aparece nada: The Hills es una casa y nada más. Lo que se contrae allí se nota abajo.

Un mundo nuevo añade los suyos a `TRACE_IDS`.

## Fases

1. The Hills (el despertar, el prado y una sola casa), las siete herramientas, The Burrows y la unión entre ambos (hecho).
2. The Nursery y The Neighborhood.
3. The Waterpark y The Fair.
4. The Inbetween, The Unwritten, The Goodnight y The Broadcast.

Cada fase termina publicada y jugable.
