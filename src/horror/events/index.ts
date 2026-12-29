import type { HorrorEvent } from '../types.ts';
import { extraSteps } from './extraSteps.ts';
import { farWord } from './farWord.ts';
import { frontDoor } from './frontDoor.ts';
import { knocking } from './knocking.ts';
import { otherLetter } from './otherLetter.ts';
import { passingBy } from './passingBy.ts';
import { phoneRings } from './phoneRings.ts';
import { putRight } from './putRight.ts';
import { secondPlace } from './secondPlace.ts';
import { secondShadow } from './secondShadow.ts';
import { stillness } from './stillness.ts';
import { stuckCloud } from './stuckCloud.ts';
import { acrossYard } from './acrossYard.ts';
import { loudspeaker } from './loudspeaker.ts';
import { overhead } from './overhead.ts';
import { axe } from './axe.ts';
import { between } from './between.ts';
import { crossing } from './crossing.ts';
import { television } from './television.ts';
import { triedHandle } from './triedHandle.ts';

/** Everything that can happen. To add something, write it in its own file and list it here. */
export const EVENTS: readonly HorrorEvent[] = [
  farWord, putRight, stillness, extraSteps, secondPlace, frontDoor, television, knocking, secondShadow, stuckCloud, otherLetter, phoneRings,
  // Behind the blue door
  triedHandle, passingBy,
  // In the wood, before anybody has been met
  axe, between, crossing,
  // In the school
  acrossYard, loudspeaker, overhead,
];
