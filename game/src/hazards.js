// The hazards, hides and corn of TURKEY TUCK, and the distance-based patterns
// that spawn them. Everything is placed in track metres (distance along the
// 1,000 m run); the world turns metres into screen pixels, so spawning is
// deterministic from the seed. Counts the entry title promises, exactly:
// 9 hides (3 per zone), 12 hazards (3 farmyard + 3 barn + 4 kitchen, plus the
// farmer's lunge and the chef's knife throw), 3 pursuers (farmer, dog, chef).

export const KIND_FENCE = 0; // low wooden fence — jump it
export const KIND_WHEELBARROW = 1; // tipped wheelbarrow — jump it
export const KIND_MUD = 2; // mud puddle — slows the turkey
export const KIND_HAYBALE = 3; // stacked hay bales — jump them
export const KIND_FORK = 4; // swinging pitchfork — time the jump
export const KIND_OIL = 5; // lamp-oil slick — slows the turkey
export const KIND_OVEN = 6; // oven door — steams, then bursts flame
export const KIND_BUTTER = 7; // melted butter — slows the turkey
export const KIND_BOARD = 8; // chopping board with a cleaver — jump it
export const KIND_TABLE = 9; // long dining table — jump it
export const KIND_CORN = 10; // corn cob pickup
export const KIND_HIDE = 11; // a hide: tuck here to disguise
export const KIND_CLEAVER = 12; // a cleaver the chef threw — jump it

// Jumpable obstacles stand this tall in pixels; the turkey's jump clears ~200 px.
export const OBSTACLE_HEIGHT = {
  [KIND_FENCE]: 46,
  [KIND_WHEELBARROW]: 52,
  [KIND_HAYBALE]: 60,
  [KIND_BOARD]: 60,
  [KIND_TABLE]: 54,
};
// And this wide in pixels (the oven body is 80 px, its flame jet 60 px).
export const OBSTACLE_WIDTH_PX = {
  [KIND_FENCE]: 26,
  [KIND_WHEELBARROW]: 60,
  [KIND_HAYBALE]: 78,
  [KIND_BOARD]: 56,
  [KIND_TABLE]: 90,
};
// How long (in metres) a slow patch is.
export const PATCH_LENGTH_M = { [KIND_MUD]: 3.5, [KIND_OIL]: 3.5, [KIND_BUTTER]: 4 };

// The nine hides, three per zone, in track order. `look` is what the turkey
// pretends to be while tucked; `label` is the hint the game shows near it.
export const HIDES = [
  { zone: 0, look: 'haystack', label: 'HAYSTACK — hold DOWN to hide!' },
  { zone: 0, look: 'pumpkin', label: 'PUMPKIN BASKET — hold DOWN to hide!' },
  { zone: 0, look: 'feedsack', label: 'FEED SACK — hold DOWN to hide!' },
  { zone: 1, look: 'cornbarrel', label: 'CORN BARREL — hold DOWN to hide!' },
  { zone: 1, look: 'grainsack', label: 'GRAIN SACK — hold DOWN to hide!' },
  { zone: 1, look: 'plank', label: 'LEAN-TO PLANK — hold DOWN to hide!' },
  { zone: 2, look: 'pot', label: 'UPTURNED POT — hold DOWN to hide!' },
  { zone: 2, look: 'servingtable', label: 'UNDER THE TABLE — hold DOWN to hide!' },
  { zone: 2, look: 'cloche', label: 'SILVER CLOCHE — hold DOWN to hide!' },
];

// One pattern chunk: a list of spawns, each `atM` metres into the chunk.
// The world lays chunks end to end from 12 m to the 1,000 m door.
function pattern(kind, atM, extra = {}) {
  return { kind, atM, ...extra };
}

const FARMYARD_PATTERNS = [
  [pattern(KIND_FENCE, 0), pattern(KIND_CORN, 2, { arc: true }), pattern(KIND_CORN, 3.4, { arc: true }), pattern(KIND_CORN, 4.8, { arc: true })],
  [pattern(KIND_MUD, 0), pattern(KIND_FENCE, 6), pattern(KIND_CORN, 8, { arc: true })],
  [pattern(KIND_WHEELBARROW, 0), pattern(KIND_CORN, 1.5), pattern(KIND_CORN, 3), pattern(KIND_CORN, 4.5)],
  [pattern(KIND_HIDE, 0, { hide: 0 }), pattern(KIND_CORN, 5), pattern(KIND_FENCE, 8)],
  [pattern(KIND_FENCE, 0), pattern(KIND_FENCE, 7.5), pattern(KIND_CORN, 2.5, { arc: true }), pattern(KIND_CORN, 10, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 1 }), pattern(KIND_MUD, 6), pattern(KIND_CORN, 9)],
  [pattern(KIND_WHEELBARROW, 0), pattern(KIND_FENCE, 7.5), pattern(KIND_CORN, 2.2, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 2 }), pattern(KIND_CORN, 4), pattern(KIND_CORN, 5.5), pattern(KIND_CORN, 7)],
];

const BARN_PATTERNS = [
  [pattern(KIND_HAYBALE, 0), pattern(KIND_CORN, 2, { arc: true }), pattern(KIND_CORN, 3.4, { arc: true })],
  [pattern(KIND_FORK, 0), pattern(KIND_CORN, 3, { arc: true }), pattern(KIND_HAYBALE, 7.5)],
  [pattern(KIND_OIL, 0), pattern(KIND_FORK, 6), pattern(KIND_CORN, 8.5, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 3 }), pattern(KIND_HAYBALE, 6), pattern(KIND_CORN, 8, { arc: true })],
  [pattern(KIND_FORK, 0), pattern(KIND_FORK, 7), pattern(KIND_CORN, 3.5, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 4 }), pattern(KIND_OIL, 6), pattern(KIND_CORN, 9.5)],
  [pattern(KIND_HAYBALE, 0), pattern(KIND_HAYBALE, 7.5), pattern(KIND_CORN, 2.5, { arc: true }), pattern(KIND_CORN, 10, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 5 }), pattern(KIND_FORK, 6), pattern(KIND_CORN, 9)],
];

const KITCHEN_PATTERNS = [
  [pattern(KIND_OVEN, 0), pattern(KIND_CORN, 3, { arc: true }), pattern(KIND_TABLE, 7.5)],
  [pattern(KIND_BUTTER, 0), pattern(KIND_BOARD, 6), pattern(KIND_CORN, 8, { arc: true })],
  [pattern(KIND_TABLE, 0), pattern(KIND_OVEN, 7.5), pattern(KIND_CORN, 3, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 6 }), pattern(KIND_BOARD, 6), pattern(KIND_CORN, 8.5, { arc: true })],
  [pattern(KIND_OVEN, 0), pattern(KIND_BUTTER, 5), pattern(KIND_TABLE, 9)],
  [pattern(KIND_HIDE, 0, { hide: 7 }), pattern(KIND_OVEN, 6), pattern(KIND_CORN, 9, { arc: true })],
  [pattern(KIND_BOARD, 0), pattern(KIND_TABLE, 7.5), pattern(KIND_CORN, 2.5, { arc: true }), pattern(KIND_CORN, 10, { arc: true })],
  [pattern(KIND_HIDE, 0, { hide: 8 }), pattern(KIND_BUTTER, 6), pattern(KIND_CORN, 9.5)],
];

export const ZONE_PATTERNS = [FARMYARD_PATTERNS, BARN_PATTERNS, KITCHEN_PATTERNS];

// Chunk lengths in metres, one per pattern row above (chunk ends after its last spawn + tail).
export const CHUNK_LENGTH_M = 26;

// Where the three pursuers wait: the dog patrols the barn, the chef throws
// knives in the kitchen. The farmer chases the whole way.
export const DOG_ANCHORS_M = [380, 470, 560];
export const CHEF_ANCHORS_M = [700, 800, 905];
