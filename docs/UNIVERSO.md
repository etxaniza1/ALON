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
| `chairs` | Bajar al sótano, donde hay una silla pequeña | Aparecen sillas pequeñas tras la puerta azul |
| `flowers` | Pisar la hierba de alrededor de la casa | Crecen flores tras la puerta azul |

En el prado no aparece nada por contagio. The Hills es enorme y la casa es solo una parte, por encargo del autor (2026-12-29): lo demás se ve a lo lejos y no se puede visitar ([TERROR](TERROR.md)). Lo que se contrae allí se notaba en el pasillo tras la puerta azul, que está guardado: mientras no haya una zona nueva, se extiende sin que se vea.

Un mundo nuevo añade los suyos a `TRACE_IDS`.

## Fases

1. The Hills (el despertar, el prado y una sola casa), y las siete herramientas (hecho).
2. Dos zonas nuevas, por encargo del autor (2026-12-25): un laboratorio abandonado bajo el sótano, tras la puerta azul, y un bosque con alguien dentro, al que se sube desde él (hecho). El laboratorio se amplió hacia abajo por encargo del autor (2026-12-29): lo que buscaban allí, y lo que tenían preparado (hecho). Ese mismo día, donde vivían los cuatro, en lugar de las celdas (hecho), y al siguiente, mucho más amplio, con un parque cubierto, cocina, lavandería y despensa (hecho). Detrás de la quinta celda, una zona de pruebas entera, por encargo del autor (2026-12-30) (hecho). Ese mismo día, la sala del aro mucho más grande, las rejas de delante de la quinta celda, un campo de entrenamiento y donde estudiaban (hecho). El bosque, ampliado por encargo del autor (2026-12-29).
   Y el instituto, solo en medio de un campo seco, por encargo del autor (2026-12-26): se llega a pie desde el bosque, cuando ya no queda nadie en él (hecho). Dentro hay alguien de tres cabezas, por encargo del autor (2026-12-27), que no es ninguno de los que estuvieron en el laboratorio (hecho). Y hay un rastro de alguien que se escondió de él antes, elegido por el autor el mismo día, sin decir de quién es (hecho). Lo que dejó guía a quien viene después: un hilo rojo, tres bordados y cómo se vence a los tres, también por encargo del autor (hecho).
3. The Nursery y The Neighborhood.
4. The Waterpark y The Fair.
5. The Inbetween, The Unwritten, The Goodnight y The Broadcast.

El pasillo que se convertía en instituto, con su aula, y el instituto tal como era están hechos y guardados: son el prólogo, y el autor los quiere para un recuerdo corto más adelante. El juego no los enseña ([ARQUITECTURA](ARQUITECTURA.md)).

The Burrows, la primera versión del segundo mundo, se retiró a petición del autor; está en el historial, en `9bdf78d`.

Cada fase termina publicada y jugable.
