import type { HorrorEvent } from '../types.ts';
import { extraSteps } from './extraSteps.ts';
import { frontDoor } from './frontDoor.ts';
import { knocking } from './knocking.ts';
import { onTheHill } from './onTheHill.ts';
import { secondPlace } from './secondPlace.ts';
import { stillness } from './stillness.ts';
import { television } from './television.ts';

/** Everything that can happen. To add something, write it in its own file and list it here. */
export const EVENTS: readonly HorrorEvent[] = [onTheHill, stillness, extraSteps, secondPlace, frontDoor, television, knocking];
