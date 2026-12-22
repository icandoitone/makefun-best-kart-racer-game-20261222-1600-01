// Saffron Sprint — Spice Market Grand Prix: shared constants, the eight racers,
// the item table and the three difficulty settings. Everything visual is drawn
// with canvas paths at run time; there are no image, font or sound files.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const RACERS = 8;

/** Road geometry: one segment is 200 world units long, the road 2100 wide. */
export const ROAD = {
  segmentLength: 200,
  rumbleLength: 3,
  width: 2100,
  lanes: 3,
  cameraHeight: 1180,
  cameraDepth: 0.84,
  drawDistance: 170,
  fogDensity: 5,
  centrifugal: 0.31,
};
export const PLAYER_Z = ROAD.cameraHeight * ROAD.cameraDepth;

/** Speeds are world units per second; the HUD shows speed / 100 as km/h. */
export const KART = {
  maxSpeed: 12200,
  accel: 4600,
  brake: -9800,
  decel: -1500,
  offRoadDecel: -7200,
  offRoadLimit: 3600,
  reverseMax: -2200,
  steerRate: 2.35,
  driftSteerRate: 3.5,
};

/** The grid: name, kart paint, helmet, scarf and a small skill offset. */
export const DRIVERS = [
  { name: 'YOU', body: '#e63b2e', dark: '#8f1d14', helmet: '#ffd23f', scarf: '#fff3d6', skill: 0 },
  { name: 'ZARA', body: '#7b2ff7', dark: '#47157f', helmet: '#f6e7ff', scarf: '#ffd23f', skill: 0.012 },
  { name: 'OMAR', body: '#0e9594', dark: '#075e5d', helmet: '#ffe8c2', scarf: '#e63b2e', skill: 0.006 },
  { name: 'PRIYA', body: '#ff7bac', dark: '#b83a68', helmet: '#7b2ff7', scarf: '#ffffff', skill: 0.016 },
  { name: 'KOFI', body: '#2fbf71', dark: '#177245', helmet: '#123524', scarf: '#ffd23f', skill: -0.004 },
  { name: 'LENA', body: '#2e86ff', dark: '#174a8f', helmet: '#ffffff', scarf: '#ff7bac', skill: 0.009 },
  { name: 'RAFI', body: '#ff8c1a', dark: '#9c4f04', helmet: '#20303c', scarf: '#0e9594', skill: -0.009 },
  { name: 'MIRA', body: '#f4c20d', dark: '#9a7603', helmet: '#e63b2e', scarf: '#7b2ff7', skill: 0.003 },
];

/** Items rolled from a spice crate. `weight` is [leading, mid-pack, trailing]. */
export const ITEMS = {
  chili: { label: 'CHILI BOOST', icon: '🌶', weight: [5, 4, 2], blurb: 'A fiery burst of speed' },
  bubble: { label: 'BUBBLE SHIELD', icon: '🫧', weight: [4, 3, 1], blurb: 'Blocks one spin-out' },
  peel: { label: 'SLICK PEEL', icon: '🍌', weight: [4, 3, 1], blurb: 'Drop it behind you' },
  starfruit: { label: 'STARFRUIT SURGE', icon: '⭐', weight: [0, 2, 5], blurb: 'Invincible, and fast' },
  triple: { label: 'TRIPLE CHILI', icon: '🌶🌶🌶', weight: [0, 2, 4], blurb: 'Three boosts in a row' },
};

export const DIFFICULTIES = [
  { id: 'market', label: 'MARKET STROLL', rivalTop: 0.90, rubber: 0.05, note: 'A gentle first race' },
  { id: 'grand', label: 'GRAND PRIX', rivalTop: 0.965, rubber: 0.07, note: 'The real spice run' },
  { id: 'inferno', label: 'INFERNO', rivalTop: 1.01, rubber: 0.09, note: 'Bring your best drift' },
];

/** Sunset spice-market palette, shared by the road, HUD and screens. */
export const PALETTE = {
  skyTop: '#33135e',
  skyMid: '#b83a68',
  skyLow: '#ff9a5c',
  sun: '#ffd98a',
  sea: '#1d6f8e',
  seaSparkle: '#ffd98a',
  silhouetteFar: '#5b2a6e',
  silhouetteNear: '#3d1a4d',
  sandLight: '#e8a56b',
  sandDark: '#dd9457',
  plazaLight: '#c96f4a',
  plazaDark: '#bc623e',
  asphaltLight: '#5a4a63',
  asphaltDark: '#52425c',
  rumbleLight: '#fff3d6',
  rumbleDark: '#e63b2e',
  lane: '#ffe9bd',
  alley: '#a85638',
  hudPanel: 'rgba(38,16,54,0.72)',
  hudPanelEdge: 'rgba(255,210,63,0.55)',
  cream: '#fff3d6',
  saffron: '#ffd23f',
  chili: '#e63b2e',
  teal: '#19c2b8',
};

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function overlap(x1, w1, x2, w2, percent = 1) {
  const half1 = (w1 * percent) / 2;
  const half2 = (w2 * percent) / 2;
  return !(x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] ?? `${n}th`;
}
