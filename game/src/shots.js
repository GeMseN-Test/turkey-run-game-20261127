// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays
// the real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot (jump the thing ahead, tuck when the farmer closes in on
// a hide, sprint when the gap is safe), so the frame is what a short game
// really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  KIND_CLEAVER,
  KIND_FORK,
  KIND_OVEN,
  OBSTACLE_HEIGHT,
  OBSTACLE_WIDTH_PX as OBSTACLE_WIDTH,
} from './hazards.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const JUMPABLE_KINDS = new Set([0, 1, 3, 8, 9]); // fence, wheelbarrow, haybale, board, table
const PLAY_SECONDS = 26;
const KITCHEN_START_M = 700;
const END_LIMIT_SECONDS = 600;

/** The autopilot: jump what is ahead, tuck when the farmer closes in on a
 * hide, sprint while the gap is safe. The title screen runs on it too.
 * With opts.noSprint it holds run speed — for staging a shot where the
 * farmer is close behind. */
export function autopilot(state, opts = {}) {
  const player = state.player;
  const input = { sprint: false, brake: false, tuckHeld: false, jump: false };
  const farmer = state.farmer;
  if (player.tucked) {
    // Stay hidden while he closes in; bolt the moment he trips or searches.
    input.tuckHeld = farmer.state === 'chase' || farmer.state === 'telegraph' || farmer.state === 'lunge';
    return input;
  }
  if (state.nearHide !== null && farmer.gapM < 14 && player.onGround) {
    input.tuckHeld = true;
    return input;
  }
  let threat = null;
  for (const item of state.items) {
    if (!item.active) continue;
    const dm = item.m - state.distanceM;
    if (dm < -1 || dm > 8) continue;
    if (JUMPABLE_KINDS.has(item.kind) || item.kind === KIND_FORK || item.kind === KIND_OVEN || item.kind === KIND_CLEAVER) {
      if (threat === null || dm < threat.dm) threat = { kind: item.kind, dm, item };
    }
  }
  if (threat !== null && player.onGround) {
    // Jump with real margin, from the geometry: the turkey's front edge
    // reaches the obstacle (wPx/2 + 56) / 26 metres before its centre does,
    // it needs ~0.5–1 m of travel to climb above the obstacle's top, and it
    // must still be above that top when the overlap ends — so the jump has
    // one window, not one distance, and this formula aims at its middle.
    // (Jumping a fixed 1.6 m early lands the turkey ON a table: the jump
    // covers 7.6 m but the table crossing is only 5.3 m.)
    const heightPx = threat.kind === KIND_OVEN
      ? (threat.item.state === 'burst' ? 96 : 54)
      : threat.kind === KIND_FORK ? 96 : (OBSTACLE_HEIGHT[threat.kind] ?? 40);
    const widthPx = threat.kind === KIND_OVEN
      ? (threat.item.state === 'burst' ? 60 : 80)
      : threat.kind === KIND_FORK ? 28 : threat.kind === KIND_CLEAVER ? 34 : (OBSTACLE_WIDTH[threat.kind] ?? 40);
    const overlapStartsDm = (widthPx / 2 + 56) / 26;
    const climbM = 0.5 + heightPx / 200;
    const jumpAt = threat.kind === KIND_CLEAVER ? 3.2 : overlapStartsDm + climbM + 0.3;
    if (threat.dm < jumpAt) input.jump = true;
  }
  // Jump the barn dog too: a turkey on the ground within 1.4 m gets barked at.
  // Jump early — the dog walks toward the turkey while it is airborne.
  if (player.onGround) {
    for (const dog of state.dogs) {
      if (!dog.active) continue;
      const dm = dog.m - state.distanceM;
      if (dm > 0 && dm < 4.5) input.jump = true;
    }
  }
  if (farmer.gapM > 26 && (threat === null || threat.dm > 3.5) && !opts.noSprint) input.sprint = true;
  return input;
}

function playForward(world, seconds, until, inputFn) {
  const steps = Math.floor(seconds / STEP);
  const drive = inputFn ?? ((state) => autopilot(state));
  for (let index = 0; index < steps; index += 1) {
    world.step(STEP, drive(world.state), false);
    if (until !== undefined && until(world.state)) break;
    if (world.state.over) break;
  }
}

/**
 * Set up the named scene and return the world, the screen to draw over it
 * and the best score to show. Retries seeds until the scene works (the play
 * scene must still be running, the kitchen scene must reach the kitchen, the
 * end scene must escape), so a screenshot is always a real game frame.
 */
export function stageShot(name) {
  if (name === 'play') {
    for (let seed = 1; seed <= 8; seed += 1) {
      const world = createWorld(createRandom(seed));
      // Hold run speed (no sprint) until the farmer has closed to ~30 m —
      // then sprint again, so the shot shows the chase: farmer in frame
      // left, turkey running, corn ahead.
      const noSprint = (state) => autopilot(state, { noSprint: true });
      playForward(world, 60, (state) => state.distanceM > 120 && state.farmer.gapM < 32 && state.player.stumbleT <= 0, noSprint);
      playForward(world, 1.5);
      if (!world.state.over && world.state.distanceM > 100) {
        return { world, screen: SCREEN_PLAY, best: world.state.score };
      }
    }
    const world = createWorld(createRandom(1));
    playForward(world, PLAY_SECONDS);
    return { world, screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'kitchen') {
    for (let seed = 1; seed <= 8; seed += 1) {
      const world = createWorld(createRandom(seed));
      playForward(world, 240, (state) => state.distanceM >= KITCHEN_START_M);
      if (!world.state.over && world.state.distanceM >= KITCHEN_START_M) {
        // Wait for a chef to wind up a throw or an oven to steam/burst, on
        // a healthy frame, so the shot shows the telegraph — not a turkey
        // mid-stumble. Never capture a stumble frame: run on until healthy.
        for (let index = 0; index < 600; index += 1) {
          world.step(STEP, autopilot(world.state), false);
          if (world.state.over) break;
          const s = world.state;
          const action = s.chefs.some((chef) => chef.windingUp > 0)
            || s.items.some((it) => it.active && it.kind === KIND_OVEN && (it.state === 'steam' || it.state === 'burst'));
          if (action && s.player.stumbleT <= 0) break;
        }
        for (let index = 0; index < 120 && world.state.player.stumbleT > 0 && !world.state.over; index += 1) {
          world.step(STEP, autopilot(world.state), false);
        }
        return { world, screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
      }
    }
    const world = createWorld(createRandom(1));
    playForward(world, 240, (state) => state.distanceM >= KITCHEN_START_M);
    return { world, screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    for (let seed = 1; seed <= 12; seed += 1) {
      const world = createWorld(createRandom(seed));
      playForward(world, END_LIMIT_SECONDS);
      if (world.state.escaped) return { world, screen: SCREEN_OVER, best: world.state.score };
    }
    const world = createWorld(createRandom(1));
    playForward(world, END_LIMIT_SECONDS);
    return { world, screen: SCREEN_OVER, best: world.state.score };
  }
  // Start: five seconds of demo play behind the title panel.
  const world = createWorld(createRandom(1));
  for (let index = 0; index < 5 / STEP; index += 1) {
    world.step(STEP, autopilot(world.state), true);
  }
  return { world, screen: SCREEN_TITLE, best: 0 };
}
