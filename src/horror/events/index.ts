import type { HorrorEvent } from '../types.ts';
import { dollsTurn, extraBed, furniture, hillsInside, lampsOut, otherView, pantry, visitor } from './dens/rooms.ts';
import { atWork } from './dens/atWork.ts';
import { applause, denFeed, denTelevision } from './dens/screens.ts';
import { extraSteps } from './extraSteps.ts';
import { farWord } from './farWord.ts';
import { frontDoor } from './frontDoor.ts';
import { knocking } from './knocking.ts';
import { otherLetter } from './otherLetter.ts';
import { putRight } from './putRight.ts';
import { secondPlace } from './secondPlace.ts';
import { secondShadow } from './secondShadow.ts';
import { stillness } from './stillness.ts';
import { stuckCloud } from './stuckCloud.ts';
import { television } from './television.ts';

/** Everything that can happen. To add something, write it in its own file and list it here. */
export const EVENTS: readonly HorrorEvent[] = [
  farWord, putRight, stillness, extraSteps, secondPlace, frontDoor, television, knocking, secondShadow, stuckCloud, otherLetter,
  // The Burrows
  denTelevision, denFeed, applause, furniture, extraBed, dollsTurn, visitor, hillsInside, otherView, lampsOut, pantry,
  atWork,
];
