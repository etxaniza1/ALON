# ALON

Videojuego de terror psicológico en primera persona, bajo un cielo perfecto. Se juega en el navegador, en ordenador y en móvil.

**Jugar: https://etxaniza1.github.io/ALON/**

| | Ordenador | Móvil |
|---|---|---|
| Moverse | WASD o flechas | Arrastrar en la mitad izquierda |
| Mirar | Ratón | Arrastrar en la mitad derecha |
| Correr | Mayús | Llevar el mando más allá del borde |
| Agacharse | C (también Ctrl en pantalla completa, con Chrome o Edge) | Botón ↓ |
| Saltar | Espacio | Botón ↑ |
| Interactuar | E o clic | Botón que aparece |
| Pantalla completa | F, o en el menú | Automática |
| Pausa | Esc | Botón de pausa |

## Desarrollo

Node 22.18 o posterior.

```
npm install
npm run dev
```

`npm run models` vuelve a esculpir los modelos y a calcular la luz de la casa (algo más de un minuto; `-- burrow --draft` para una versión rápida). `npm run sky` recalcula las nubes y necesita `ffmpeg`.

- [Arquitectura](docs/ARQUITECTURA.md)
- [Terror: director, acontecimientos y entidades](docs/TERROR.md)
- [Universo: mundos, contaminación y fases](docs/UNIVERSO.md)
- [Arte y sonido](docs/ARTE_Y_SONIDO.md)
- [Limitaciones conocidas](docs/LIMITACIONES.md)

Tipografía Andika, de SIL International, con licencia OFL. Todo lo demás es original.
