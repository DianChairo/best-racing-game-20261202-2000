// Ember Coast GP — the circuit. One job: turn the control points into a sampled centreline
// and answer "where on the track is this point?" for physics, AI, laps and the minimap.
import { TRACK_HALF_WIDTH, TRACK_POINTS } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

/** Catmull-Rom interpolation of four control points at t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: [{x, y, angle}] with angle the driving direction. */
export function buildTrack() {
  const points = [];
  const n = TRACK_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const samples = points.map((p, i) => {
    const next = points[(i + 1) % points.length];
    return { x: p[0], y: p[1], angle: Math.atan2(next[1] - p[1], next[0] - p[0]) };
  });
  return { samples, count: samples.length, halfWidth: TRACK_HALF_WIDTH };
}

/**
 * Nearest centreline sample to (x, y), searched in a window around `hint` so a car
 * mid-corner never snaps to the far side of the loop. Returns {index, dist, along}.
 */
export function nearestSample(track, x, y, hint) {
  const { samples, count } = track;
  const window = 60;
  let best = hint;
  let bestDist = Infinity;
  for (let d = -window; d <= window; d += 1) {
    const i = (hint + d + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestDist) };
}

/** Signed distance from the centreline: negative is inside the left edge, positive right. */
export function lateralOffset(track, sampleIndex, x, y) {
  const s = track.samples[sampleIndex];
  const dx = x - s.x;
  const dy = y - s.y;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return dx * nx + dy * ny;
}

/** Curvature ahead: the heading change over the next `ahead` samples, in radians. */
export function curvatureAhead(track, index, ahead) {
  const { samples, count } = track;
  const a0 = samples[index].angle;
  const a1 = samples[(index + ahead) % count].angle;
  let diff = a1 - a0;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return diff;
}

/** How far along the loop a sample index is, as a fraction of one lap. */
export function lapFraction(track, index) {
  return index / track.count;
}
