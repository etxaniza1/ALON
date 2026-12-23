import type { HorrorEvent } from '../types.ts';
import { dollsTurn, extraBed, furniture, hillsInside, lampsOut, otherView, pantry, visitor } from './dens/rooms.ts';
import { atWork } from './dens/atWork.ts';
import { applause, denFeed, denTelevision } from './dens/screens.ts';
import { busArrives } from './busArrives.ts';
import { doorAppears } from './doorAppears.ts';
import { doorColour } from './doorColour.ts';
import { extraSteps } from './extraSteps.ts';
import { farWord } from './farWord.ts';
import { fieldTelevision } from './fieldTelevision.ts';
import { footprints } from './footprints.ts';
import { frontDoor } from './frontDoor.ts';
import { knocking } from './knocking.ts';
import { otherLetter } from './otherLetter.ts';
import { putRight } from './putRight.ts';
import { reflection, secondShadow } from './second.ts';
import { secondPlace } from './secondPlace.ts';
import { stillness } from './stillness.ts';
import { stuckCloud } from './stuckCloud.ts';
import { television } from './television.ts';
import { theFirst } from './theFirst.ts';
import { treeSwing } from './treeSwing.ts';
import { tunnelMelody } from './tunnelMelody.ts';
import { chairsTurn, flowersTurn } from './turned.ts';

/** Everything that can happen. To add something, write it in its own file and list it here. */
export const EVENTS: readonly HorrorEvent[] = [
  farWord, putRight, stillness, extraSteps, secondPlace, frontDoor, television, knocking,
  treeSwing, fieldTelevision, doorColour, footprints, secondShadow, reflection, stuckCloud, doorAppears,
  theFirst, otherLetter, tunnelMelody, busArrives, flowersTurn, chairsTurn,
  // The Burrows
  denTelevision, denFeed, applause, furniture, extraBed, dollsTurn, visitor, hillsInside, otherView, lampsOut, pantry,
  atWork,
];
