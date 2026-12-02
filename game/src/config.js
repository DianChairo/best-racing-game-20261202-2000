// Ember Coast GP — tables and constants. One job: the numbers every other file reads.
// The track is a closed coastal loop; the cars are three original machines that play differently.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1700;
export const TRACK_HALF_WIDTH = 58;
export const TOTAL_LAPS = 3;
export const STEP = 1 / 60;

// Ember Coast Circuit control points (closed loop, clockwise, start on the bottom straight
// heading east). The hairpin sits top-right, the S-curves across the top, the long sweeper
// down the left side.
export const TRACK_POINTS = [
  [420, 1380], [900, 1420], [1350, 1380], [1800, 1300], [2150, 1150],
  [2320, 850], [2280, 520], [2050, 320], [1650, 260], [1250, 300],
  [950, 240], [600, 300], [380, 480], [300, 800], [380, 1080],
];

// Three cars, three ways to drive the same track. Pick with 1 / 2 / 3 on the title screen.
export const CARS = [
  {
    id: 'comet', name: 'Comet', color: '#e63946', dark: '#8f1d27', accent: '#ffd166',
    topSpeed: 560, accel: 430, grip: 8.5, turn: 2.7,
    blurb: 'Balanced — quick everywhere, forgiving in the hairpin.',
  },
  {
    id: 'falcon', name: 'Falcon', color: '#4361ee', dark: '#1d2f7a', accent: '#90e0ef',
    topSpeed: 625, accel: 380, grip: 7.5, turn: 2.5,
    blurb: 'Top speed — fastest on the straights, brake early for corners.',
  },
  {
    id: 'badger', name: 'Badger', color: '#f4b400', dark: '#8a6500', accent: '#222222',
    topSpeed: 520, accel: 475, grip: 10.5, turn: 3.1,
    blurb: 'Handling — grips and goes, out-brakes everyone into the S-curves.',
  },
];

// The six-car field: the player plus five rivals, each with a name, a car and a skill level.
export const RIVALS = [
  { name: 'Mara', car: 1, skill: 0.99, color: '#4361ee' },
  { name: 'Ivo', car: 2, skill: 0.97, color: '#f4b400' },
  { name: 'Suki', car: 0, skill: 0.95, color: '#06d6a0' },
  { name: 'Dario', car: 1, skill: 0.93, color: '#9b5de5' },
  { name: 'Petra', car: 2, skill: 0.90, color: '#f15bb5' },
];

export const PLAYER_NAME = 'You';
export const KMH_PER_PX = 0.45;
export const RACE_TITLE = 'Ember Coast GP';
export const TRACK_NAME = 'Ember Coast Circuit';
