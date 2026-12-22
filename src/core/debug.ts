import type { Game } from './Game.ts';

/** Only loaded with `?debug`. Lets the automated checks step time and set up situations. */
export const expose = (game: Game): void => {
  Object.assign(window, {
    alon: {
      game,
      /** Advance simulated time without drawing every frame. */
      run(seconds: number, dt = 1 / 60): void {
        game.manual = true;
        const render = game.renderer.render.bind(game.renderer);
        game.renderer.render = () => {};
        for (let t = 0; t < seconds; t += dt) game.frame(dt);
        game.renderer.render = render;
      },
      draw(): void { game.manual = true; game.frame(1 / 60); },
      force: (id: string): boolean => { game.context.time = game.time; return game.director.force(id, game.context); },
      go(x: number, z: number, yaw: number, pitch = 0, y?: number): void {
        game.player.teleport(x, y ?? game.hills.field.height(x, z) + 0.05, z);
        game.player.yaw = yaw;
        game.rig.face(yaw, pitch);
      },
    },
  });
};
