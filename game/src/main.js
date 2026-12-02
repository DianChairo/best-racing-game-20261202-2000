// Ember Coast GP — boot and the race itself. One job: the state machine (title, start
// lights, racing, results), the frame loop, lap times, positions, skid marks and particles.
import { CARS, RIVALS, STEP, TOTAL_LAPS, TRACK_NAME, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { buildTrack } from './track.js';
import { driveAI, makeCar, placeOnGrid, separateCars, speedKmh, stepCar } from './cars.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import {
  SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PLAY, SCREEN_TITLE,
  cameraFor, drawFinish, drawHUD, drawSpeedLines, drawTitle, drawWorld,
  formatTime, makeScenery, mulberry32,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput();
const audio = makeAudio();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const game = {
  track: buildTrack(),
  scenery: null,
  cars: [],
  player: null,
  positions: [],
  screen: SCREEN_TITLE,
  selectedCar: 0,
  countdown: 0,
  countdownLight: 0,
  raceTime: 0,
  raceStarted: false,
  lapStart: 0,
  message: '',
  messageColor: '#ffd166',
  messageUntil: 0,
  skidMarks: [],
  particles: [],
  frozen: false,
  shot: shotName,
  rng: mulberry32(20261202),
};

game.scenery = makeScenery(game.track, mulberry32(20261202));

/** Build a fresh six-car grid for the selected car. */
function buildGrid() {
  game.cars = [];
  const playerCar = makeCar(CARS[game.selectedCar], 'You', true);
  game.player = playerCar;
  game.cars.push(playerCar);
  RIVALS.forEach((rival) => {
    const car = makeCar(CARS[rival.car], rival.name, false);
    car.skill = rival.skill;
    game.cars.push(car);
  });
  // Grid order: rivals shuffled by skill, player starts last — overtaking is the game.
  const order = [1, 2, 3, 4, 5, 0];
  order.forEach((carIndex, slot) => placeOnGrid(game.cars[carIndex], game.track, slot));
  game.positions = [...game.cars].sort((a, b) => b.progress - a.progress);
}

/** Reset everything to a fresh race, ready for the lights. */
game.resetRace = function resetRace() {
  buildGrid();
  game.raceTime = 0;
  game.lapStart = 0;
  game.message = '';
  game.messageUntil = 0;
  game.skidMarks = [];
  game.particles = [];
  game.countdown = 0;
  game.countdownLight = 0;
  game.raceStarted = false;
};

function showMessage(text, color, seconds) {
  game.message = text;
  game.messageColor = color || '#ffd166';
  game.messageUntil = game.raceTime + seconds;
}

/** Start the lights: three reds, then go. */
function startRace() {
  game.resetRace();
  game.screen = SCREEN_COUNTDOWN;
  game.countdown = 0;
  game.countdownLight = 0;
  audio.ensure();
}

/** Advance the world one step: cars, collisions, marks, particles, lap times, positions. */
game.stepWorld = function stepWorld(dt) {
  const prevLaps = game.player.lapsDone;
  for (const car of game.cars) {
    const prevLap = car.lapsDone;
    stepCar(car, game.track, dt);
    if (car.lapsDone > prevLap && !car.finished) {
      const lapTime = game.raceTime - game.lapStart;
      if (car.isPlayer) {
        if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
        if (car.lapsDone === TOTAL_LAPS - 1) showMessage('FINAL LAP!', '#ffd166', 2.5);
        else if (car.lapsDone < TOTAL_LAPS) showMessage(`LAP ${car.lapsDone + 1}`, '#ffffff', 1.5);
      }
      if (car.lapsDone >= TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = game.raceTime;
        if (car.isPlayer) {
          showMessage('FINISH!', '#06d6a0', 3);
          audio.fanfare();
        }
      }
    }
    if (car.drifting) addSkid(car);
    if (car.scraping) addSparks(car);
    else if (car.offTrack && Math.abs(car.speed) > 120) addDust(car);
  }
  separateCars(game.cars);
  game.positions = [...game.cars].sort((a, b) => b.progress - a.progress);
  if (game.player.lapsDone > prevLaps) game.lapStart = game.raceTime;
  // Particles age and die; skid marks fade slowly.
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  for (let i = game.skidMarks.length - 1; i >= 0; i -= 1) {
    game.skidMarks[i].alpha -= dt * 0.03;
    if (game.skidMarks[i].alpha <= 0.05) game.skidMarks.splice(i, 1);
  }
  if (game.skidMarks.length > 900) game.skidMarks.splice(0, game.skidMarks.length - 900);
  if (game.raceTime > game.messageUntil) game.message = '';
  const finishedCount = game.cars.filter((c) => c.finished).length;
  if (game.player.finished && finishedCount >= game.cars.length - 1 && game.screen === SCREEN_PLAY) {
    game.finishRace();
  }
};

game.finishRace = function finishRace() {
  game.positions = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  game.screen = SCREEN_FINISH;
};

function addSkid(car) {
  const bx = car.x - Math.cos(car.angle) * 12;
  const by = car.y - Math.sin(car.angle) * 12;
  const px = -Math.sin(car.angle);
  const py = Math.cos(car.angle);
  for (const side of [-7, 7]) {
    const x = bx + px * side;
    const y = by + py * side;
    const last = game.skidMarks[game.skidMarks.length - 1];
    if (last && last.side === side) {
      game.skidMarks.push({ x1: last.x2, y1: last.y2, x2: x, y2: y, alpha: 0.55, side });
    } else {
      game.skidMarks.push({ x1: x, y1: y, x2: x + 1, y2: y + 1, alpha: 0.55, side });
    }
  }
}

function addSparks(car) {
  for (let i = 0; i < 3; i += 1) {
    game.particles.push({
      x: car.x + (game.rng() - 0.5) * 20,
      y: car.y + (game.rng() - 0.5) * 20,
      vx: (game.rng() - 0.5) * 160,
      vy: (game.rng() - 0.5) * 160,
      life: 0.35, maxLife: 0.35, size: 2 + game.rng() * 2, color: '#ffb703',
    });
  }
}

function addDust(car) {
  game.particles.push({
    x: car.x + (game.rng() - 0.5) * 24,
    y: car.y + (game.rng() - 0.5) * 24,
    vx: (game.rng() - 0.5) * 40,
    vy: (game.rng() - 0.5) * 40,
    life: 0.7, maxLife: 0.7, size: 4 + game.rng() * 4, color: '#c9b18a',
  });
}

/** One frame: read input, advance the race, draw everything. */
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(STEP * 2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  input.update();

  if (!game.frozen) {
    if (input.wasPressed('KeyM')) {
      const muted = audio.toggleMute();
      showMessage(muted ? 'SOUND OFF' : 'SOUND ON', '#ffffff', 1);
    }
    if (game.screen === SCREEN_TITLE) {
      if (input.wasPressed('Digit1')) game.selectedCar = 0;
      if (input.wasPressed('Digit2')) game.selectedCar = 1;
      if (input.wasPressed('Digit3')) game.selectedCar = 2;
      if (input.wasPressed('Enter') || startClicked()) startRace();
    } else if (game.screen === SCREEN_COUNTDOWN) {
      const prevLight = game.countdownLight;
      game.countdown += dt;
      game.countdownLight = Math.min(3, Math.floor(game.countdown / 0.8));
      if (game.countdownLight > prevLight && game.countdownLight < 3) audio.countdown(game.countdownLight);
      if (game.countdown >= 2.4) {
        game.screen = SCREEN_PLAY;
        game.raceStarted = true;
        game.lapStart = 0;
        audio.countdown(3);
        showMessage('GO!', '#06d6a0', 1.2);
      }
    } else if (game.screen === SCREEN_PLAY) {
      game.raceTime += dt;
      const p = game.player;
      p.throttle = input.up ? 1 : 0;
      p.brake = input.down ? 1 : 0;
      p.steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
      p.handbrake = input.handbrake;
      for (const car of game.cars) {
        if (!car.isPlayer) driveAI(car, game.track, game.cars, dt, game.raceTime);
      }
      game.stepWorld(dt);
      audio.engine(speedKmh(p), p.scraping, true);
      if (input.wasPressed('KeyR')) startRace();
    } else if (game.screen === SCREEN_FINISH) {
      if (input.wasPressed('KeyR') || input.wasPressed('Enter')) startRace();
      if (input.wasPressed('Escape')) {
        game.resetRace();
        game.screen = SCREEN_TITLE;
      }
    }
  }

  const camera = cameraFor(game, game.shot);
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawWorld(ctx, game, camera, now / 1000);
  if (game.screen === SCREEN_PLAY || game.screen === SCREEN_COUNTDOWN) {
    drawSpeedLines(ctx, speedKmh(game.player), game.rng);
    drawHUD(ctx, game);
  } else if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game);
  } else if (game.screen === SCREEN_FINISH) {
    drawHUD(ctx, game);
    drawFinish(ctx, game);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

function startClicked() {
  if (!input.clicked) return false;
  return input.mouseX >= VIEW_WIDTH / 2 - 150 && input.mouseX <= VIEW_WIDTH / 2 + 150
    && input.mouseY >= 478 && input.mouseY <= 512;
}

game.resetRace();
game.screen = SCREEN_TITLE;
if (shotName) {
  stageShot(shotName, game);
  game.frozen = true;
}
void TRACK_NAME;
void formatTime;
requestAnimationFrame(frame);
