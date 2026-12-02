// Ember Coast GP — cars. One job: how a car moves (player physics with drift and
// off-track drag) and how a rival drives the circuit (lookahead steering, braking for
// corners, a little rubber-banding so the field stays close).
import { CARS, KMH_PER_PX, TOTAL_LAPS } from './config.js';
import { curvatureAhead, lateralOffset, nearestSample } from './track.js';

export function makeCar(def, name, isPlayer) {
  return {
    def, name, isPlayer,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    sample: 0, progress: 0, lap: 1, lapsDone: 0, checkpoint: false,
    finished: false, finishTime: 0, bestLap: 0, lapStart: 0,
    offTrack: false, scraping: false, drifting: false,
    steer: 0, throttle: 0, brake: 0, handbrake: false,
    skill: 1, boost: 0,
  };
}

/** Place the car on the grid: slot 0 is the front row, two cars a row, behind the line. */
export function placeOnGrid(car, track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const index = (track.count - 14 - row * 9 + track.count) % track.count;
  const s = track.samples[index];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  car.x = s.x + nx * side * 26;
  car.y = s.y + ny * side * 26;
  car.angle = s.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.sample = index;
  car.progress = 0;
  car.lap = 1;
  car.lapsDone = 0;
  car.checkpoint = false;
  car.finished = false;
}

/** Advance one car one physics step. `track` is the circuit, `dt` seconds. */
export function stepCar(car, track, dt) {
  const def = car.def;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const rightX = -forwardY;
  const rightY = forwardX;
  const lateralSpeed = car.vx * rightX + car.vy * rightY;

  // Throttle, brake and reverse along the car's nose.
  if (car.throttle > 0) {
    const top = def.topSpeed * (car.boost > 0 ? 1.06 : 1);
    if (forwardSpeed < top) {
      car.vx += forwardX * def.accel * car.throttle * dt;
      car.vy += forwardY * def.accel * car.throttle * dt;
    }
  }
  if (car.brake > 0) {
    if (forwardSpeed > 5) {
      car.vx -= forwardX * 620 * car.brake * dt;
      car.vy -= forwardY * 620 * car.brake * dt;
    } else {
      car.vx -= forwardX * 300 * car.brake * dt;
      car.vy -= forwardY * 300 * car.brake * dt;
      if (forwardSpeed < -130) {
        car.vx = forwardX * -130;
        car.vy = forwardY * -130;
      }
    }
  }

  // Steering bites harder the faster the car goes, then fades near top speed; the handbrake
  // loosens the rear so the car slides instead of gripping.
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 170);
  const grip = car.handbrake ? 2.1 : def.grip;
  const turnRate = def.turn * speedFactor * (1 - Math.min(0.35, Math.abs(forwardSpeed) / def.topSpeed * 0.35));
  car.angle += car.steer * turnRate * dt * (forwardSpeed >= 0 ? 1 : -1);
  car.drifting = car.handbrake && Math.abs(forwardSpeed) > 180 && Math.abs(lateralSpeed) > 60;

  // Grip bleeds off sideways velocity; rolling drag and grass drag slow the car down.
  const decay = Math.exp(-grip * dt);
  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  const newRightX = -newForwardY;
  const newRightY = newForwardX;
  const newForward = car.vx * newForwardX + car.vy * newForwardY;
  const newLateral = (car.vx * newRightX + car.vy * newRightY) * decay;
  car.vx = newForwardX * newForward + newRightX * newLateral;
  car.vy = newForwardY * newForward + newRightY * newLateral;
  const drag = car.offTrack ? 0.55 : 0.12;
  car.vx *= Math.exp(-drag * dt);
  car.vy *= Math.exp(-drag * dt);

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // The wall: past the asphalt the car is pushed back, scrapes and loses speed.
  const prevSample = car.sample;
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  const lat = lateralOffset(track, near.index, car.x, car.y);
  const limit = track.halfWidth + 4;
  car.offTrack = Math.abs(lat) > track.halfWidth;
  car.scraping = false;
  if (Math.abs(lat) > limit) {
    const s = track.samples[near.index];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const over = Math.abs(lat) - limit;
    const sign = lat > 0 ? 1 : -1;
    car.x -= nx * sign * over;
    car.y -= ny * sign * over;
    car.vx *= 0.86;
    car.vy *= 0.86;
    car.speed = Math.hypot(car.vx, car.vy);
    car.scraping = true;
  }

  // Lap bookkeeping: the checkpoint halfway round stops a shortcut across the line
  // counting as a lap; crossing the line with it set completes the lap.
  const frac = near.index / track.count;
  if (frac > 0.45 && frac < 0.55) car.checkpoint = true;
  // Crossing the line means the sample index wrapped from near the end of the loop to
  // near the start, with the halfway checkpoint set since the last crossing.
  if (near.index < track.count * 0.1 && prevSample > track.count * 0.8 && car.checkpoint) {
    car.lapsDone += 1;
    car.lap = Math.min(TOTAL_LAPS, car.lapsDone + 1);
    car.checkpoint = false;
  }
  car.progress = car.lapsDone * track.count + near.index;
}

/** Speed in km/h for the readout. */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * KMH_PER_PX);
}

/** Rival driver: steer at a point ahead, brake for the corner after it, mind the car ahead. */
export function driveAI(car, track, cars, dt, raceTime) {
  const def = car.def;
  const look = 14 + Math.floor(Math.abs(car.speed) / 40);
  const target = track.samples[(car.sample + look) % track.count];
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  car.steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Brake early when the corner ahead is sharp: the faster the approach, the earlier.
  const corner = Math.abs(curvatureAhead(track, car.sample, 34));
  const cornerSpeed = 620 - corner * 620;
  const targetSpeed = Math.max(190, Math.min(def.topSpeed, cornerSpeed)) * car.skill * (car.boost > 0 ? 1.05 : 1);
  const ahead = nearestCarAhead(car, cars);
  const crowded = ahead !== null && ahead < 70;
  if (car.speed > targetSpeed || crowded) {
    car.throttle = 0;
    car.brake = car.speed > targetSpeed + 40 || crowded ? 1 : 0.4;
  } else {
    car.throttle = 1;
    car.brake = 0;
  }
  car.handbrake = false;

  // Rubber-band: a rival far behind gets a nudge, one far ahead eases off, so the field
  // stays close for the whole race instead of spreading out.
  const leader = Math.max(...cars.map((c) => c.progress));
  const gap = leader - car.progress;
  car.boost = gap > 900 ? 1 : 0;
  if (gap < -900) car.throttle *= 0.85;
  void raceTime;
  void dt;
}

/** Distance to the nearest car ahead on the road, or null when the road is clear. */
function nearestCarAhead(car, cars) {
  let best = null;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 0 && gap < 400) {
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const d = Math.hypot(dx, dy);
      if (best === null || d < best) best = d;
    }
  }
  return best;
}

/** Simple separation so cars do not drive through each other on the grid and in traffic. */
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 34;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
