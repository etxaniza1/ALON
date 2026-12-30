# ALON: reglas permanentes

Terror psicológico 3D en primera persona para navegador, ordenador y móvil. Lee también
[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md), [docs/TERROR.md](docs/TERROR.md) y [docs/ARTE_Y_SONIDO.md](docs/ARTE_Y_SONIDO.md).

## Lo que no se toca sin aprobación del autor

- **El lore está abierto.** Nada de conclusiones ni explicaciones explícitas, ni en textos, ni en objetos, ni en sonidos.
- Los nombres de las entidades no se muestran nunca al jugador.
- La carta dice `Population: 1` y `...` en la primera partida y siempre al empezar a jugar. Sus otras versiones están en `LETTERS` (`strings.ts`); ninguna explica nada.
- Solo existe lo que se ha encargado, en cuatro fases ([docs/UNIVERSO.md](docs/UNIVERSO.md)). No se declara hecho nada que sea un hueco, ni se sustituye contenido que ya funciona.
- Una opción que se ofrece («Abrir», «Sentarse») tiene que hacer lo que dice.

## Tono

- El miedo nace del contraste con un lugar feliz, a plena luz. Sin sustos constantes, sin abuso de VHS, ruido, niebla ni oscuridad.
- La incertidumbre va primero. Un acontecimiento puede ocurrir sin que nadie lo vea.
- Lo que existe dentro del mundo (carta, escritos, voces) está siempre en inglés: `inWorld()`. Menús, botones y subtítulos van con `t()`, en inglés de partida y en español si se elige.
- El protagonista habla, poco y sin saber más que el jugador (`src/config/voice.ts`). El bufón habla solo en sus dos escenas, por encargo del autor (2026-12-25 y 2026-12-27), y no explica nada. El protagonista no siente miedo: suena a curiosidad o a que no entiende (2026-12-27), en tono normal, sin entusiasmo (2026-12-28). El sol del bosque también habla, por encargo del autor (2026-12-25), que pidió darle lore al mundo: dice lo que ha visto, a medias, y nunca quién es quién. En el instituto hay uno que solo repite lo que han dicho otros. No hay narrador.
- Sin tutorial, NPC que expliquen, flechas, objetivos ni minimapa. La única llave es la de la puerta azul, por encargo del autor, y no sirve hasta tener la marca que da el bufón; no se añaden otras sin preguntar. Sin música constante.
- Una puerta se abre siempre alejándose de quien la abre.
- Todo diseño, modelo y sonido es original. No se copian personajes ni assets protegidos.

## Código

- TypeScript estricto. Imports con extensión `.ts`. Sin `any` fuera de `tools/checks`.
- Un sistema por carpeta de `src/`. Se comunican por `EventBus` o por interfaces, no importándose por dentro.
- Los números de ajuste van en `src/config/`, los textos en `src/config/strings.ts` (español e inglés).
- `HeightField` es la única fuente de alturas; `houseSite.ts` es la única definición de la casa. Los usan el juego y las herramientas de modelado.
- Aleatoriedad del juego: siempre con el `Rng` que se recibe.
- Sin dependencias nuevas salvo que ahorren mucho. En ejecución solo hay dos: `three` y `@dimforge/rapier3d-compat`.
- Cada mundo es una `Zone` con su propia carga. Entre mundos se pasa andando: sin fundidos ni cargas visibles.
- El protagonista tiene poderes, por encargo del autor (2026-12-25), y con ellos podrá defenderse. De momento hay dos, con la misma mano. El primero: levanta el índice derecho, salen naipes de él y lo que le lancen vuelve a quien lo lanzó; no sirve contra golpes. El segundo, por encargo del autor (2026-12-27): con el dedo en alto, corta de cerca con esos mismos naipes; lo aprende del bufón al salir del laboratorio, antes del bosque (2026-12-29). Hay vida, también por encargo suyo ese día: si se acaba, se vuelve al punto de aparición. El espejo de mano solo sirve para dar con el bufón (encargo del autor, 2026-12-26) ([docs/TERROR.md](docs/TERROR.md)). No se añaden otros, ni armas corrientes, sin preguntar. Las demás herramientas no hacen daño a nadie. Perder una nunca bloquea nada.
- Rutas de assets siempre relativas (`import.meta.env.BASE_URL`): el juego vive en `/ALON/`.

## Antes de dar algo por hecho

```
npm test              # reglas del terreno, del director, de los dos mundos y de la biblioteca de sonido
npm run build         # tipos y compilación
npm run check:play    # juega de verdad en Chrome: los dos mundos, herramientas, entidades, guardado, consola (`-- --only=below,tools` para una parte)
npm run check:touch   # versión móvil, vertical y horizontal
npm run check:live    # unos segundos en tiempo real, midiendo el sonido que sale
npm run check:fullscreen  # pantalla completa y Ctrl+W con teclas reales (xvfb, openbox, xdotool)
npm run shots -- living near   # capturas en .shots/
```

Las cinco últimas necesitan `npm run build` antes, y Chrome en `/usr/bin/google-chrome` o en la variable `CHROME`.
No se da por terminado nada que no se haya comprobado. Lo que no se pueda comprobar se dice.

Publicar es hacer push a `main`: `.github/workflows/deploy.yml` prueba, compila y publica en GitHub Pages.
