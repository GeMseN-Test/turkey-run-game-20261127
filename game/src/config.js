// TURKEY TUCK — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Distance is measured in
// metres; the world scrolls at PX_PER_M pixels per metre. The turkey runs right,
// the farmer chases from the left, and the gap between them is the only life:
// reach 1,000 m and burst out the kitchen back door into the pine forest.

export const FIELD = { width: 1280, height: 720, groundY: 640 };
export const TURKEY_X = 300;
export const PX_PER_M = 26;
export const GOAL_M = 1000;

export const STEP = 1 / 60;

export const TURKEY = {
  width: 64,
  height: 56,
  // metres per second: base run, sprint (hold Right), brake (hold Left), bolt after untuck.
  baseSpeed: 6.2,
  sprintSpeed: 7.6,
  brakeSpeed: 3.6,
  boltSpeed: 9.5,
  boltSeconds: 1.2,
  // Jump: 860 px/s up against 1400 px/s^2 gravity clears ~260 px for ~1.23 s,
  // so the turkey stays above a 54 px table for 6.8 m of travel — the table's
  // whole 5.3 m crossing, with room to spare at base speed and at a sprint.
  jumpVelocity: 860,
  gravity: 1400,
  coyoteSeconds: 0.12,
  bufferSeconds: 0.12,
  stumbleSeconds: 0.8,
  // How long the farmer may be kept waiting at a hide before he gets suspicious.
  tuckSuspicionSeconds: 2.2,
  tuckSearchSeconds: 0.8,
};

export const FARMER = {
  // The farmer runs a little faster than the turkey's base pace, slower than a sprint.
  speed: 6.9,
  startGapM: 60,
  safeGapM: 55,
  lungeRangeM: 12,
  lungeTelegraphSeconds: 0.5,
  lungeDashMps: 6.0,
  lungeSeconds: 0.6,
  stumbleGainM: 12,
  dogBarkGainM: 12,
  ovenGainM: 12,
};

export const CORN = { points: 10, gapBonusM: 1.5 };
export const OVERSHOOT = { points: 150, gapResetM: 55 };
export const ZONE_BONUS = 100;
export const ESCAPE_BONUS = 500;

// Three zones, each with its own palette, hazards and hides. Numbers in the
// entry title must match these lists exactly: 3 zones, 3 pursuers, 9 hides,
// 12 hazards (3 farmyard + 3 barn + 4 kitchen + farmer lunge + chef knife throw).
export const ZONES = [
  {
    name: 'FARMYARD',
    fromM: 0,
    toM: 330,
    sky: ['#f7a94b', '#e2703a'],
    hills: '#c96f2e',
    ground: '#a4713a',
    groundDark: '#8a5a2c',
    accent: '#7d9b3f',
    label: 'ZONE 1 — THE FARMYARD',
  },
  {
    name: 'BARN',
    fromM: 330,
    toM: 660,
    sky: ['#5a3d24', '#33241a'],
    hills: '#241812',
    ground: '#6b4a2f',
    groundDark: '#54371f',
    accent: '#e8a33c',
    label: 'ZONE 2 — THE BARN',
  },
  {
    name: 'KITCHEN',
    fromM: 660,
    toM: 1000,
    sky: ['#8c2f22', '#571b16'],
    hills: '#3d130e',
    ground: '#c9b18a',
    groundDark: '#a8895f',
    accent: '#e5534b',
    label: 'ZONE 3 — THE HARVEST KITCHEN',
  },
];

export const PALETTE = {
  backdrop: '#1c130c',
  turkey: '#8a5230',
  turkeyDark: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c'],
  head: '#f2ead8',
  beak: '#e8a33c',
  wattle: '#e5534b',
  feather: '#f2ead8',
  farmerShirt: '#3f6db3',
  farmerOveralls: '#2e4a7a',
  farmerSkin: '#e8b88a',
  farmerHat: '#d9c27a',
  dog: '#5a4632',
  chefHat: '#f2f2f2',
  chefCoat: '#e8e4da',
  knife: '#d7dce3',
  knifeHandle: '#3a2a1a',
  corn: '#f2c94c',
  cornHusk: '#7d9b3f',
  panel: '#241a12',
  panelEdge: '#e8a33c',
  text: '#fdf6e3',
  muted: '#c9b18a',
  danger: '#e5534b',
  good: '#7dd069',
  hudBar: '#2a1f14',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'turkey-tuck.best';

// World step events, as bit flags, so the loop can react (sounds, announcements)
// without the world knowing about screens or speakers.
export const EVENT_STUMBLE = 1;
export const EVENT_CORN = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_OVERSHOOT = 16;
export const EVENT_DODGED = 32;
export const EVENT_ZONE = 64;
export const EVENT_BARK = 128;
export const EVENT_LUNGE = 256;
