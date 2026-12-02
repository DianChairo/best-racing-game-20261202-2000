// Ember Coast GP — screenshot scenes behind ?shot=cover|race|drift|finish|title.
// Each one plays the real race forward from a fresh grid for a fixed number of steps,
// steered by the same rival-driver brain, so the frame is what a real race looks like
// and the same scene always gives the same frame.
import { STEP } from './config.js';
import { driveAI } from './cars.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The player's autopilot: the rival brain, driving the player's car at full skill. */
function autopilot(game, car, dt) {
  driveAI(car, game.track, game.cars, dt, game.raceTime);
}

/** Run the race forward `seconds` with every car driven, player included. */
function simulate(game, seconds, handbrakeInHairpin) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.raceTime += STEP;
    for (const car of game.cars) {
      if (car.isPlayer) {
        autopilot(game, car, STEP);
        if (handbrakeInHairpin && car.sample > 250 && car.sample < 320) car.handbrake = true;
      } else {
        driveAI(car, game.track, game.cars, STEP, game.raceTime);
      }
    }
    game.stepWorld(STEP);
    if (game.player.lapsDone >= 3) break;
  }
}

/**
 * Set the game to the named scene and return the screen to draw. Unknown names stage the
 * cover. The scenes are: cover (lap 2, mid-pack, flat out), race (a corner battle),
 * drift (handbrake through the hairpin, skid marks and sparks), finish (the results
 * after the chequered flag) and title (the car-pick screen over the whole circuit).
 */
export function stageShot(name, game) {
  game.resetRace();
  if (name === 'title') {
    game.screen = SCREEN_TITLE;
    return SCREEN_TITLE;
  }
  if (name === 'finish') {
    game.screen = SCREEN_PLAY;
    game.raceStarted = true;
    simulate(game, 120, false);
    game.finishRace();
    game.screen = SCREEN_FINISH;
    return SCREEN_FINISH;
  }
  if (name === 'drift') {
    game.screen = SCREEN_PLAY;
    game.raceStarted = true;
    simulate(game, 14, true);
    // Keep sliding through the hairpin for a beat so the skid marks read.
    for (let i = 0; i < Math.floor(0.9 / STEP); i += 1) {
      game.raceTime += STEP;
      for (const car of game.cars) {
        if (car.isPlayer) {
          autopilot(game, car, STEP);
          car.handbrake = true;
        } else driveAI(car, game.track, game.cars, STEP, game.raceTime);
      }
      game.stepWorld(STEP);
    }
    return SCREEN_PLAY;
  }
  // cover and race: a lap and a half of real racing, frozen mid-corner in the pack.
  game.screen = SCREEN_PLAY;
  game.raceStarted = true;
  simulate(game, name === 'race' ? 22 : 30, false);
  return SCREEN_PLAY;
}
