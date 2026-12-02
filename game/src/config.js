// DUSTLINE GP — every tuning number, colour and track shape in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps that win the race. */
export const RACE_LAPS = 3;

/** Checkpoints around the circuit; a lap only counts after all of them, in order. */
export const CHECKPOINTS = 8;

/** Track half-width in pixels (asphalt from centreline to edge). */
export const TRACK_HALF_WIDTH = 48;

/** Player car tuning. Speeds are px/s; the HUD shows km/h = speed * KMH_PER_PX_S. */
export const PLAYER = {
  accel: 230,
  brake: 380,
  reverseMax: 60,
  topSpeed: 210,
  offTrackTopSpeed: 95,
  offTrackAccel: 100,
  steerRate: 3.1,
  grip: 8.5,
  length: 36,
  width: 18,
};

/** Display conversion: 210 px/s reads as 252 km/h on the HUD. */
export const KMH_PER_PX_S = 1.2;

/** Boost pads: extra acceleration and top speed while a car sits on one. */
export const BOOST = { accel: 230, topSpeed: 270, length: 70 };

/** The four cars on the grid: you plus three rivals. */
export const DRIVERS = [
  { name: 'YOU', color: '#ffcf3d', dark: '#c78d00', number: 7, topSpeed: 210, skill: 1.0, offset: 0 },
  { name: 'MARLOWE', color: '#e5484d', dark: '#8f1d20', number: 21, topSpeed: 205, skill: 0.97, offset: -16 },
  { name: 'OKAFOR', color: '#3fa7ff', dark: '#155a9e', number: 44, topSpeed: 208, skill: 0.99, offset: 14 },
  { name: 'SATO', color: '#7ee787', dark: '#2c7a35', number: 12, topSpeed: 201, skill: 0.95, offset: 6 },
];

/** Ember Ridge Circuit: closed-loop control points, driven clockwise. */
export const TRACK_POINTS = [
  [280, 620], [720, 630], [1040, 610], [1150, 500],
  [1180, 320], [1130, 180], [980, 110], [700, 105],
  [470, 130], [380, 230], [290, 210], [150, 300],
  [110, 450], [140, 580],
];

/** Named corners, shown on the title screen and in the corner-callout HUD. */
export const CORNERS = [
  { at: 0.10, name: 'T1 — Sunset Sweep' },
  { at: 0.24, name: 'T2 — Ridge Hairpin' },
  { at: 0.52, name: 'The Esses' },
  { at: 0.68, name: 'T7 — Dust Bowl' },
  { at: 0.86, name: 'T9 — Paddock Bend' },
];

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'dustline-gp.best-time';

export const PALETTE = {
  grass: '#2e5d33',
  grassDark: '#274f2c',
  grassLight: '#37703c',
  asphalt: '#3a3d44',
  asphaltEdge: '#e8e6df',
  curbRed: '#d43d2a',
  curbWhite: '#f2efe6',
  centerLine: '#d8d4c4',
  boost: '#39d5ff',
  boostDark: '#0e7ea8',
  sand: '#c9a86a',
  tree: '#1d4a24',
  treeLight: '#2f6b35',
  stand: '#8a6d3b',
  panel: 'rgba(12, 16, 22, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.14)',
  text: '#f4f1e6',
  muted: '#a9b0a4',
  accent: '#ffcf3d',
  red: '#ff5a4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Segoe UI", system-ui, sans-serif';
