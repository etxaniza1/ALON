import { CORRIDOR_Y, at } from '../world/corridor/layout.ts';
import { SCHOOL_Y } from '../world/school/layout.ts';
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
      /** The hall and the school of what came before, which the game itself never asks for: `await alon.beyond()` first. With them there, the blue door leads to them. */
      beyond: (): Promise<boolean> => game.corridor.prepare().then(() => game.school.prepare()),
      /** The school as it is in the game, in the middle of its plain, and everything on the way there. */
      school: (): Promise<boolean> => game.lab.prepare().then(() => game.lab.onward()).then(() => game.forest.onward()),
      /** So many metres in from the blue door, `aside` to the right of the middle. */
      in(s: number, turn = 0, pitch = 0, aside = 0): void {
        (game as unknown as { travel(to: string): void }).travel('corridor');
        const p = at(s);
        game.player.teleport(p.x - p.dz * aside, CORRIDOR_Y + 0.05, p.z + p.dx * aside);
        game.player.yaw = Math.atan2(-p.dx, -p.dz) + turn;
        game.rig.face(game.player.yaw, pitch);
      },
      /** Anywhere behind the blue door, by where it is. */
      at(zone: 'lab' | 'forest' | 'corridor' | 'school', x: number, z: number, yaw: number, pitch = 0, y = 0.05): void {
        (game as unknown as { travel(to: string): void }).travel(zone);
        game.player.teleport(x, zone === 'corridor' ? CORRIDOR_Y + y : zone === 'school' && y > 2 ? game.school.floorAt(x, z, SCHOOL_Y + y) + 0.05 : game[zone].floorAt(x, z) + y, z);
        game.player.yaw = yaw;
        game.rig.face(yaw, pitch);
      },
      go(x: number, z: number, yaw: number, pitch = 0, y?: number): void {
        (game as unknown as { travel(to: string): void }).travel('hills');
        game.player.teleport(x, y ?? game.hills.field.height(x, z) + 0.05, z);
        game.player.yaw = yaw;
        game.rig.face(yaw, pitch);
      },
    },
  });
};
