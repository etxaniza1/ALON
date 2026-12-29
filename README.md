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
| Coger lo que hay por ahí | E o clic mirándolo | Botón que aparece |
| Usar lo que se lleva en la mano | Q, clic derecho, o clic sin nada delante | Botón con su dibujo |
| Sacar o guardar lo que se lleva | Rueda o 1 | Botón de cambio |
| Pantalla completa | F, o en el menú | Automática |
| Pausa | Esc | Botón de pausa |

## Desarrollo

Node 22.18 o posterior.

```
npm install
npm run dev
```

Los objetos se modelan antes en Blender: `pip install bpy numpy && python tools/blender/house.py` (o `school.py`, o `bag.py`). Los del bosque, con `tools/blender/wood/build.py`. El paisaje de las ventanas del instituto se hace con `tools/blender/meadow.py` (necesita también `pillow`; unos diez minutos, o segundos con `--draft`). `npm run models` vuelve a esculpir los modelos y a calcular la luz de los interiores. Tarda varios minutos; se puede pedir una parte (`house`, `corridor`, `school`, `bag`) y una versión rápida (`-- corridor --draft`). `npm run sky` recalcula las nubes y necesita `ffmpeg`.

- [Arquitectura](docs/ARQUITECTURA.md)
- [Terror: director, acontecimientos y entidades](docs/TERROR.md)
- [Universo: mundos, contaminación y fases](docs/UNIVERSO.md)
- [Arte y sonido](docs/ARTE_Y_SONIDO.md)
- [Limitaciones conocidas](docs/LIMITACIONES.md)

Tipografía Andika, de SIL International, con licencia OFL. Voz e imágenes de la cara del sol generadas con [elevenlabs.io](https://elevenlabs.io). Todo lo demás es original.
