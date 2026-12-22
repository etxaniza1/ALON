# Universo

Documento interno. **Nada de esto se le explica al jugador**: sirve para que lugares, entidades y acontecimientos sean coherentes.

## Fundamento

Todo lo que alguien imaginó y nunca llegó a existir acaba en el mismo sitio: programas cancelados antes de rodarse, personajes a medias, casas pensadas. Tres estados:

- **Sin escribir.** Nunca se imaginó del todo. No tiene forma: sonidos, sombras, presencias.
- **Olvidado.** Tuvo identidad y se abandonó. Es casi todo lo que hay.
- **Despierto.** Tiene conciencia propia. Rarísimo, y altera lo que toca.

El jugador cree ser el único despierto. No lo es. De dónde viene **no se decide ni se insinúa como respuesta**.

Ley única: lo incompleto adquiere rasgos de aquello con lo que entra en contacto. De ahí las imitaciones.

## Contaminación (`src/contamination/`)

Al tocar un lugar o presenciar algo, un rastro empieza a extenderse a otros. Se guarda en el navegador, crece solo, en parte al azar, también entre partidas, y se aplica donde nadie mira. No tiene indicador de ningún tipo.

| Rastro | Se contrae | Se nota |
|---|---|---|
| `melody` | Oír la caja de música del túnel | Suena a lo lejos; desde el nivel 3, bajo el televisor de la casa |
| `chairs` | Entrar en el claro de las sillas | Aparecen sillas pequeñas por las colinas |
| `flowers` | Pisar el campo de flores | Las mismas filas crecen hacia la puerta de la casa |
| `door` | Cruzar una puerta blanca | Aparecen más puertas, y llevan más lejos |

Un mundo nuevo añade los suyos a `TRACE_IDS`.

## Fases

1. The Hills (hecho); herramientas, The Burrows y la unión entre ambos (sin empezar).
2. The Nursery y The Neighborhood.
3. The Waterpark y The Fair.
4. The Inbetween, The Unwritten, The Goodnight y The Broadcast.

Cada fase termina publicada y jugable.
