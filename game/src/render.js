// Ember Coast GP — rendering. One job: everything the player sees, drawn on one canvas:
// the coast, the circuit, the cars, the speed you can feel, and the HUD that stays off the road.
import { CARS, RACE_TITLE, TRACK_NAME, TOTAL_LAPS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { speedKmh } from './cars.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_FINISH = 'finish';

/** Precomputed decoration so the coast looks the same every frame. */
export function makeScenery(track, rng) {
  const trees = [];
  const houses = [];
  for (let i = 0; i < 90; i += 1) {
    const x = 60 + rng() * 2480;
    const y = 60 + rng() * 1580;
    let near = false;
    for (let s = 0; s < track.count; s += 8) {
      const dx = track.samples[s].x - x;
      const dy = track.samples[s].y - y;
      if (dx * dx + dy * dy < 130 * 130) { near = true; break; }
    }
    if (!near) trees.push({ x, y, r: 9 + rng() * 9 });
  }
  for (let i = 0; i < 8; i += 1) {
    houses.push({ x: 980 + i * 90 + rng() * 30, y: 1080 + rng() * 60, w: 46, h: 34, hue: 20 + rng() * 30 });
  }
  return { trees, houses };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export { mulberry32 };

/** Camera: follow the player, zoomed so the next corner is visible; fit mode shows the loop. */
export function cameraFor(state, shot) {
  if (shot === 'cover') {
    return { x: 1310, y: 830, zoom: 0.47 };
  }
  const p = state.player;
  const lookX = p.x + Math.cos(p.angle) * 140;
  const lookY = p.y + Math.sin(p.angle) * 140;
  return { x: lookX, y: lookY, zoom: 0.85 };
}

export function drawWorld(ctx, state, camera, time) {
  const { track, scenery, skidMarks, particles } = state;
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Grass, sand and sea: the coast the circuit runs along.
  ctx.fillStyle = '#3d8b4f';
  ctx.fillRect(camera.x - VIEW_WIDTH, camera.y - VIEW_HEIGHT, VIEW_WIDTH * 2, VIEW_HEIGHT * 2);
  ctx.fillStyle = '#e8d29a';
  ctx.beginPath();
  ctx.ellipse(2350, 150, 420, 260, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f7fc4';
  ctx.beginPath();
  ctx.ellipse(2450, 60, 500, 220, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(2450, 60, 430, 180, 0.3, 0.4, 2.2);
  ctx.stroke();

  // Houses of the little town inside the loop.
  for (const h of scenery.houses) {
    ctx.fillStyle = `hsl(${h.hue}, 60%, 55%)`;
    ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.fillStyle = '#5b3a29';
    ctx.beginPath();
    ctx.moveTo(h.x - 4, h.y);
    ctx.lineTo(h.x + h.w / 2, h.y - 16);
    ctx.lineTo(h.x + h.w + 4, h.y);
    ctx.closePath();
    ctx.fill();
  }
  // Trees.
  for (const t of scenery.trees) {
    ctx.fillStyle = '#1f6b2e';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2fa04a';
    ctx.beginPath();
    ctx.arc(t.x - 3, t.y - 3, t.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTrack(ctx, track);
  drawSkids(ctx, skidMarks);
  drawParticles(ctx, particles);
  for (const car of state.cars) drawCar(ctx, car, time);
  ctx.restore();
}

/** The asphalt ribbon: dark tarmac, red-white kerbs, edge lines and the chequered line. */
function drawTrack(ctx, track) {
  const { samples, count } = track;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Runoff apron.
  ctx.strokeStyle = '#c9b18a';
  ctx.lineWidth = track.halfWidth * 2 + 26;
  ctx.beginPath();
  samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = track.halfWidth * 2;
  ctx.beginPath();
  samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
  ctx.stroke();
  // Kerbs: red and white dashes along both edges.
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < count; i += 16) {
      const s = samples[i];
      const nx = -Math.sin(s.angle) * side;
      const ny = Math.cos(s.angle) * side;
      const on = Math.floor(i / 16) % 2 === 0;
      ctx.fillStyle = on ? '#e63946' : '#f8f9fa';
      ctx.save();
      ctx.translate(s.x + nx * (track.halfWidth + 2), s.y + ny * (track.halfWidth + 2));
      ctx.rotate(s.angle);
      ctx.fillRect(-14, -7, 28, 14);
      ctx.restore();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Start / finish: chequered band across the road at sample 0.
  const s0 = samples[0];
  const nx = -Math.sin(s0.angle);
  const ny = Math.cos(s0.angle);
  const fx = Math.cos(s0.angle);
  const fy = Math.sin(s0.angle);
  for (let r = -2; r < 2; r += 1) {
    for (let c = -7; c < 7; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      const cx = s0.x + fx * r * 8 + nx * c * 8;
      const cy = s0.y + fy * r * 8 + ny * c * 8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s0.angle);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
  }
}

function drawSkids(ctx, skidMarks) {
  ctx.lineCap = 'round';
  for (const m of skidMarks) {
    ctx.strokeStyle = `rgba(15,15,15,${m.alpha})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A car from above: body, nose stripe, cockpit, rear wing, wheels that steer. */
function drawCar(ctx, car, time) {
  void time;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const w = 34;
  const h = 18;
  // Wheels.
  ctx.fillStyle = '#111111';
  const steer = car.steer * 0.35;
  wheel(ctx, 10, -h / 2 - 2, steer);
  wheel(ctx, 10, h / 2 + 2, steer);
  wheel(ctx, -11, -h / 2 - 2, 0);
  wheel(ctx, -11, h / 2 + 2, 0);
  // Body with a nose that tapers: each car reads as a different silhouette.
  ctx.fillStyle = car.def.dark;
  roundRect(ctx, -w / 2 - 2, -h / 2 - 1, w + 4, h + 2, 7);
  ctx.fill();
  ctx.fillStyle = car.def.color;
  ctx.beginPath();
  ctx.moveTo(w / 2 + 2, 0);
  ctx.lineTo(w / 2 - 8, -h / 2 + 1);
  ctx.lineTo(-w / 2, -h / 2 + 2);
  ctx.lineTo(-w / 2, h / 2 - 2);
  ctx.lineTo(w / 2 - 8, h / 2 - 1);
  ctx.closePath();
  ctx.fill();
  // Nose stripe and cockpit.
  ctx.fillStyle = car.def.accent;
  ctx.fillRect(2, -2, 14, 4);
  ctx.fillStyle = '#10202f';
  roundRect(ctx, -6, -6, 12, 12, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  roundRect(ctx, -4, -4, 8, 8, 3);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = car.def.dark;
  ctx.fillRect(-w / 2 - 4, -h / 2 - 3, 5, h + 6);
  // Player marker: a small white chevron above the player's car.
  if (car.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -h / 2 - 12);
    ctx.lineTo(-6, -h / 2 - 20);
    ctx.lineTo(6, -h / 2 - 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Name tag above rivals.
  if (!car.isPlayer) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 11px sans-serif';
    const tw = ctx.measureText(car.name).width;
    ctx.fillRect(car.x - tw / 2 - 4, car.y - 34, tw + 8, 15);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.name, car.x, car.y - 26);
  }
}

function wheel(ctx, x, y, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer);
  ctx.fillRect(-5, -2.5, 10, 5);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Speed lines at the screen edges when the player is flat out. */
export function drawSpeedLines(ctx, speedKmhValue, rng) {
  if (speedKmhValue < 190) return;
  const count = Math.floor((speedKmhValue - 180) / 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i += 1) {
    const side = rng() < 0.5 ? 0 : 1;
    const x = side === 0 ? rng() * 90 : VIEW_WIDTH - rng() * 90;
    const y = rng() * VIEW_HEIGHT;
    const len = 30 + rng() * 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }
}

/** The HUD: lap, position, time, speed and the minimap — kept to the edges, off the road. */
export function drawHUD(ctx, state) {
  const p = state.player;
  const pos = state.positions.indexOf(p) + 1;
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap and race time.
  panel(ctx, 16, 14, 250, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 44);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`TIME ${formatTime(state.raceTime)}`, 30, 66);
  // Top-centre: position.
  panel(ctx, VIEW_WIDTH / 2 - 110, 14, 220, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${ordinal(pos)} / ${state.cars.length}`, VIEW_WIDTH / 2, 44);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#b8c4d6';
  ctx.fillText(p.lap === TOTAL_LAPS && state.raceTime > 2 ? 'FINAL LAP' : 'EMBER COAST CIRCUIT', VIEW_WIDTH / 2, 66);
  // Top-right: speed.
  panel(ctx, VIEW_WIDTH - 236, 14, 220, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${speedKmh(p)}`, VIEW_WIDTH - 78, 50);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#b8c4d6';
  ctx.fillText('km/h', VIEW_WIDTH - 30, 50);
  ctx.fillStyle = '#2a2f3a';
  ctx.fillRect(VIEW_WIDTH - 222, 62, 192, 8);
  ctx.fillStyle = p.offTrack ? '#e63946' : '#06d6a0';
  ctx.fillRect(VIEW_WIDTH - 222, 62, 192 * Math.min(1, Math.abs(p.speed) / p.def.topSpeed), 8);
  // Bottom-left: best lap and car.
  ctx.textAlign = 'left';
  ctx.font = '15px sans-serif';
  panel(ctx, 16, VIEW_HEIGHT - 56, 300, 42);
  ctx.fillStyle = '#ffffff';
  const best = p.bestLap > 0 ? formatTime(p.bestLap) : '--:--.---';
  ctx.fillText(`BEST LAP ${best}   ·   ${p.def.name.toUpperCase()}`, 30, VIEW_HEIGHT - 29);
  // Bottom-right: minimap.
  drawMinimap(ctx, state);
  // Centre messages.
  if (state.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(state.message, VIEW_WIDTH / 2 + 3, 163);
    ctx.fillStyle = state.messageColor || '#ffd166';
    ctx.fillText(state.message, VIEW_WIDTH / 2, 160);
  }
  // Countdown lights.
  if (state.screen === SCREEN_COUNTDOWN) {
    const cx = VIEW_WIDTH / 2;
    const cy = 220;
    ctx.fillStyle = 'rgba(10,12,18,0.85)';
    roundRect(ctx, cx - 120, cy - 34, 240, 68, 12);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const lit = state.countdownLight > i;
      ctx.fillStyle = lit ? '#ff3b30' : '#3a3f4a';
      ctx.beginPath();
      ctx.arc(cx - 80 + i * 80, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,59,48,0.35)';
        ctx.beginPath();
        ctx.arc(cx - 80 + i * 80, cy, 30, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GET READY — lights out and go!', cx, cy + 62);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMinimap(ctx, state) {
  const { track } = state;
  const mw = 220;
  const mh = 132;
  const mx = VIEW_WIDTH - mw - 16;
  const my = VIEW_HEIGHT - mh - 16;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 16);
  const sx = mw / 2600;
  const sy = mh / 1700;
  ctx.strokeStyle = '#8d99ae';
  ctx.lineWidth = 5;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = mx + s.x * sx;
    const py = my + s.y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.def.color;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Title screen: the game name, the three cars to choose from, the controls. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(RACE_TITLE, VIEW_WIDTH / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  ctx.fillText(`${TRACK_NAME}  ·  3 laps  ·  6 cars  ·  first across the line wins`, VIEW_WIDTH / 2, 168);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#b8c4d6';
  ctx.fillText('PICK YOUR CAR — press 1, 2 or 3, then ENTER or click START', VIEW_WIDTH / 2, 224);
  CARS.forEach((car, i) => {
    const x = VIEW_WIDTH / 2 - 330 + i * 330;
    const y = 250;
    const selected = state.selectedCar === i;
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.22)' : 'rgba(10,14,22,0.72)';
    roundRect(ctx, x - 140, y, 280, 190, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // Car seen from above, parked for inspection.
    ctx.save();
    ctx.translate(x, y + 78);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = car.dark;
    roundRect(ctx, -19, -11, 38, 22, 7);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(11, -9);
    ctx.lineTo(-17, -8);
    ctx.lineTo(-17, 8);
    ctx.lineTo(11, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#10202f';
    roundRect(ctx, -7, -6, 12, 12, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${i + 1} · ${car.name}`, x, y + 132);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#b8c4d6';
    ctx.fillText(car.blurb, x, y + 158);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('▶  START RACE', VIEW_WIDTH / 2, 500);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#b8c4d6';
  ctx.fillText('Drive: ↑ / W accelerate · ↓ / S brake & reverse · ← → steer · SPACE handbrake drift', VIEW_WIDTH / 2, 548);
  ctx.fillText('Brake early for the hairpin and the S-curves — the corner is where the race is won.   M mute · R restart', VIEW_WIDTH / 2, 576);
  ctx.fillText('Six cars, three laps, one chequered flag. No network, no account, just driving.', VIEW_WIDTH / 2, 624);
}

/** Results screen: the finishing order with times, and how to race again. */
export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  const pos = state.positions.indexOf(state.player) + 1;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(pos === 1 ? '🏆 YOU WIN THE EMBER COAST GP!' : `FINISH — ${ordinal(pos)} PLACE`, VIEW_WIDTH / 2, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Your best lap ${state.player.bestLap > 0 ? formatTime(state.player.bestLap) : '—'}  ·  Press R to race again`, VIEW_WIDTH / 2, 150);
  const order = [...state.positions];
  const topY = 190;
  order.forEach((car, i) => {
    const y = topY + i * 56;
    ctx.fillStyle = car.isPlayer ? 'rgba(255,209,102,0.2)' : 'rgba(10,14,22,0.7)';
    roundRect(ctx, VIEW_WIDTH / 2 - 280, y, 560, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${ordinal(i + 1)}`, VIEW_WIDTH / 2 - 260, y + 30);
    ctx.fillStyle = car.def.color;
    ctx.fillRect(VIEW_WIDTH / 2 - 200, y + 12, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.isPlayer ? 'You' : car.name, VIEW_WIDTH / 2 - 168, y + 30);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `LAP ${car.lap}/${TOTAL_LAPS}`, VIEW_WIDTH / 2 + 260, y + 30);
  });
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const ms = Math.floor((s - whole) * 1000);
  return `${m}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
