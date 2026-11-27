// The game's rules and state, with no drawing and no browser in it: the
// turkey, the farmer's gap (the only life), the hazards and hides, the dog
// and the chef, spawning, collisions, score, zones and the 1,000 m escape.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import {
  CORN,
  ESCAPE_BONUS,
  EVENT_BARK,
  EVENT_CAUGHT,
  EVENT_CORN,
  EVENT_DODGED,
  EVENT_ESCAPED,
  EVENT_LUNGE,
  EVENT_OVERSHOOT,
  EVENT_STUMBLE,
  EVENT_ZONE,
  FARMER,
  FIELD,
  GOAL_M,
  OVERSHOOT,
  PX_PER_M,
  STEP,
  TURKEY,
  TURKEY_X,
  ZONE_BONUS,
  ZONES,
} from './config.js';
import {
  CHUNK_LENGTH_M,
  DOG_ANCHORS_M,
  CHEF_ANCHORS_M,
  HIDES,
  KIND_BOARD,
  KIND_BUTTER,
  KIND_CLEAVER,
  KIND_CORN,
  KIND_FENCE,
  KIND_FORK,
  KIND_HAYBALE,
  KIND_HIDE,
  KIND_MUD,
  KIND_OIL,
  KIND_OVEN,
  KIND_TABLE,
  KIND_WHEELBARROW,
  OBSTACLE_HEIGHT,
  OBSTACLE_WIDTH_PX,
  PATCH_LENGTH_M,
  ZONE_PATTERNS,
} from './hazards.js';
import { createChef, createDog, createFarmer } from './farmer.js';

export const POOL_SIZE = 96;

const JUMPABLE = new Set([KIND_FENCE, KIND_WHEELBARROW, KIND_HAYBALE, KIND_BOARD, KIND_TABLE]);
const SLOW = new Set([KIND_MUD, KIND_OIL, KIND_BUTTER]);

function overlaps(ax, aw, bx, bw) {
  return ax < bx + bw && ax + aw > bx;
}

export function createWorld(random) {
  const farmer = createFarmer();
  const dogs = DOG_ANCHORS_M.map((anchorM) => createDog(anchorM));
  const chefs = CHEF_ANCHORS_M.map((anchorM) => createChef(anchorM));
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false, kind: KIND_FENCE, m: 0, wPx: 0, hPx: 0,
      arc: false, hideIndex: -1, state: 'idle', timer: 0, speedMps: 0,
    });
  }
  const feathers = [];
  for (let index = 0; index < 24; index += 1) {
    feathers.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }
  const state = {
    distanceM: 0,
    bonus: 0,
    score: 0,
    zoneIndex: 0,
    zoneBannerT: 0,
    elapsed: 0,
    over: false,
    escaped: false,
    caught: false,
    player: {
      y: 0, vy: 0, onGround: true, coyote: 0, buffer: 0,
      stumbleT: 0, tucked: false, tuckT: 0, boltT: 0, slow: false,
    },
    items,
    feathers,
    farmer,
    dogs,
    chefs,
    nearHide: null,
    spawnCursorM: 12,
    lastPattern: -1,
    chefWarnM: -1,
  };

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].active) return items[index];
    }
    return null;
  }

  function freeFeather() {
    for (let index = 0; index < feathers.length; index += 1) {
      if (!feathers[index].active) return feathers[index];
    }
    return feathers[0];
  }

  function burstFeathers(x, y, count) {
    for (let index = 0; index < count; index += 1) {
      const feather = freeFeather();
      feather.active = true;
      feather.x = x;
      feather.y = y;
      feather.vx = (random() - 0.5) * 260;
      feather.vy = -40 - random() * 160;
      feather.life = 0.9 + random() * 0.5;
    }
  }

  function spawnItem(kind, m, extra = {}) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = kind;
    item.m = m;
    item.wPx = OBSTACLE_WIDTH_PX[kind] ?? 0;
    item.hPx = OBSTACLE_HEIGHT[kind] ?? 0;
    item.arc = extra.arc ?? false;
    item.hideIndex = extra.hide ?? -1;
    item.state = 'idle';
    item.timer = 0;
    item.speedMps = extra.speedMps ?? 0;
  }

  function spawnChunk() {
    const zoneIndex = state.distanceM < 330 ? 0 : state.distanceM < 660 ? 1 : 2;
    const zoneM = state.spawnCursorM < 330 ? 0 : state.spawnCursorM < 660 ? 1 : 2;
    void zoneIndex;
    const patterns = ZONE_PATTERNS[zoneM];
    let pick = Math.floor(random() * patterns.length);
    if (patterns.length > 1 && pick === state.lastPattern) pick = (pick + 1) % patterns.length;
    state.lastPattern = pick;
    for (const spawn of patterns[pick]) {
      spawnItem(spawn.kind, state.spawnCursorM + spawn.atM, spawn);
    }
    state.spawnCursorM += CHUNK_LENGTH_M;
  }

  function reset() {
    state.distanceM = 0;
    state.bonus = 0;
    state.score = 0;
    state.zoneIndex = 0;
    state.zoneBannerT = 0;
    state.elapsed = 0;
    state.over = false;
    state.escaped = false;
    state.caught = false;
    state.player.y = 0;
    state.player.vy = 0;
    state.player.onGround = true;
    state.player.coyote = 0;
    state.player.buffer = 0;
    state.player.stumbleT = 0;
    state.player.tucked = false;
    state.player.tuckT = 0;
    state.player.boltT = 0;
    state.player.slow = false;
    for (const item of items) item.active = false;
    for (const feather of feathers) feather.active = false;
    state.nearHide = null;
    state.spawnCursorM = 12;
    state.lastPattern = -1;
    state.chefWarnM = -1;
    farmer.reset();
    for (const dog of dogs) dog.reset();
    for (const chef of chefs) chef.reset();
    // The opening chunk is always gentle: one fence, corn over it.
    spawnItem(KIND_FENCE, 18);
    spawnItem(KIND_CORN, 20, { arc: true });
    spawnItem(KIND_CORN, 21.4, { arc: true });
    spawnItem(KIND_CORN, 22.8, { arc: true });
    state.spawnCursorM = 38;
  }

  function stumble() {
    const player = state.player;
    if (player.stumbleT > 0 || player.tucked) return 0;
    player.stumbleT = TURKEY.stumbleSeconds;
    farmer.gapM = Math.max(0.5, farmer.gapM - FARMER.stumbleGainM);
    burstFeathers(TURKEY_X + 32, FIELD.groundY - 40, 6);
    return EVENT_STUMBLE;
  }

  /**
   * One fixed step. input: { sprint, brake, tuckHeld, jump } — jump is a
   * one-shot flag the caller sets on the frame it was pressed. With `demo`
   * set, the farmer can never catch the turkey (title-screen backdrop).
   */
  function step(dt, input, demo = false) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    const player = state.player;

    while (state.spawnCursorM < state.distanceM + 60 && state.spawnCursorM < GOAL_M - 8) spawnChunk();

    // --- the nearest hide, for tucking ---
    state.nearHide = null;
    for (const item of items) {
      if (!item.active || item.kind !== KIND_HIDE) continue;
      if (Math.abs(item.m - state.distanceM) < 2.4) {
        state.nearHide = item;
        break;
      }
    }

    // --- tucking: hold DOWN near a hide to disguise as it ---
    if (input.tuckHeld && player.onGround && state.nearHide !== null && player.stumbleT <= 0) {
      if (!player.tucked) {
        player.tucked = true;
        player.tuckT = 0;
      }
      player.tuckT += dt;
    } else if (player.tucked) {
      player.tucked = false;
      player.tuckT = 0;
      player.boltT = TURKEY.boltSeconds;
    }

    // --- speed: stumble and tuck stop the turkey; sprint rebuilds the gap ---
    let speed = TURKEY.baseSpeed;
    if (player.stumbleT > 0 || player.tucked) speed = 0;
    else if (player.boltT > 0) speed = TURKEY.boltSpeed;
    else if (input.brake) speed = TURKEY.brakeSpeed;
    else if (input.sprint) speed = TURKEY.sprintSpeed;
    player.slow = false;
    for (const item of items) {
      if (!item.active || !SLOW.has(item.kind) || !player.onGround) continue;
      const halfLenPx = ((PATCH_LENGTH_M[item.kind] / 2) * PX_PER_M);
      const patchX = TURKEY_X + (item.m - state.distanceM) * PX_PER_M;
      if (overlaps(TURKEY_X, TURKEY.width, patchX - halfLenPx, halfLenPx * 2)) {
        player.slow = true;
        break;
      }
    }
    if (player.slow && speed > 0) speed *= 0.45;
    const turkeySpeed = speed;

    // --- jump: coyote time + input buffer, so jumps feel fair ---
    if (player.onGround) player.coyote = TURKEY.coyoteSeconds;
    else player.coyote = Math.max(0, player.coyote - dt);
    if (input.jump) player.buffer = TURKEY.bufferSeconds;
    else player.buffer = Math.max(0, player.buffer - dt);
    if (player.buffer > 0 && player.coyote > 0 && player.stumbleT <= 0 && !player.tucked) {
      player.vy = TURKEY.jumpVelocity;
      player.onGround = false;
      player.coyote = 0;
      player.buffer = 0;
    }
    if (!player.onGround) {
      player.vy -= TURKEY.gravity * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.onGround = true;
      }
    }
    if (player.stumbleT > 0) player.stumbleT = Math.max(0, player.stumbleT - dt);
    if (player.boltT > 0) player.boltT = Math.max(0, player.boltT - dt);

    state.distanceM += turkeySpeed * dt;
    state.score = Math.floor(state.distanceM) + state.bonus;

    // --- zones: the farmyard, the barn, the kitchen ---
    const zoneIndex = state.distanceM < 330 ? 0 : state.distanceM < 660 ? 1 : 2;
    if (zoneIndex !== state.zoneIndex) {
      state.zoneIndex = zoneIndex;
      state.zoneBannerT = 2.5;
      state.bonus += ZONE_BONUS;
      events |= EVENT_ZONE;
    }
    if (state.zoneBannerT > 0) state.zoneBannerT -= dt;

    // --- items: move, trigger, collide ---
    const feetY = FIELD.groundY - player.y;
    for (const item of items) {
      if (!item.active) continue;
      const itemX = TURKEY_X + (item.m - state.distanceM) * PX_PER_M;
      if (itemX < -320 || item.m < state.distanceM - 12) {
        item.active = false;
        continue;
      }
      if (item.kind === KIND_CLEAVER) {
        item.m -= 20 * dt;
        if (player.onGround && !player.tucked && player.stumbleT <= 0
          && overlaps(TURKEY_X + 8, TURKEY.width - 16, itemX, 34)
          && feetY > FIELD.groundY - 30) {
          events |= stumble();
          item.active = false;
        } else if (player.tucked && state.nearHide !== null && Math.abs(item.m - state.nearHide.m) < 0.6) {
          item.active = false; // the hide takes the cleaver: clink.
        }
        continue;
      }
      if (item.kind === KIND_FORK) {
        if (item.timer > 0) {
          item.timer -= dt;
          continue;
        }
        const phase = (state.elapsed * 2.2) % (Math.PI * 2);
        const dangerous = phase > Math.PI * 0.7 && phase < Math.PI * 1.3;
        if (dangerous && player.onGround && !player.tucked && player.stumbleT <= 0
          && overlaps(TURKEY_X + 8, TURKEY.width - 16, itemX - 14, 28)
          && feetY > FIELD.groundY - 96) {
          events |= stumble();
          item.timer = 1.2; // one hit per swing: no double-hit on the same fork.
        }
        continue;
      }
      if (item.kind === KIND_OVEN) {
        // Arms only while the turkey is 4–14 m away: it cannot re-arm while
        // the turkey is pinned on top of it, and it switches off once passed.
        if (item.m - state.distanceM < -2) item.active = false;
        else if (item.state === 'idle' && item.m - state.distanceM < 14 && item.m - state.distanceM > 4) {
          item.state = 'steam';
          item.timer = 0.7;
        } else if (item.state === 'steam') {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.state = 'burst';
            item.timer = 1.0;
          }
        } else if (item.state === 'burst') {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.state = 'cool';
            item.timer = 1.5;
          }
        } else if (item.state === 'cool') {
          item.timer -= dt;
          if (item.timer <= 0) item.state = 'idle';
        }
        // The oven body is a low 54 px box; only its flame jet (96 px tall,
        // 60 px wide, burst only) is tall. Both are jumpable with the 200 px
        // jump — the body crossing is 4.9 m, the flame crossing 4.2 m.
        // A hit knocks the oven over: one oven, one hit, never a pin.
        const ovenTopPx = item.state === 'burst' ? 96 : 54;
        const ovenHalfPx = item.state === 'burst' ? 30 : 40;
        if (!player.tucked && player.stumbleT <= 0
          && overlaps(TURKEY_X + 8, TURKEY.width - 16, itemX - ovenHalfPx, ovenHalfPx * 2)
          && feetY > FIELD.groundY - ovenTopPx) {
          events |= stumble();
          item.active = false;
        }
        continue;
      }
      if (item.kind === KIND_CORN) {
        const cornY = FIELD.groundY - (item.arc ? 74 : 22);
        const cornX = itemX;
        if (!player.tucked && Math.abs(cornX + 12 - (TURKEY_X + 32)) < 44
          && Math.abs(cornY + 12 - (feetY - 28)) < 48) {
          item.active = false;
          state.bonus += CORN.points;
          farmer.gapM = Math.min(90, farmer.gapM + CORN.gapBonusM);
          events |= EVENT_CORN;
        }
        continue;
      }
      if (JUMPABLE.has(item.kind)) {
        if (!player.tucked && player.stumbleT <= 0
          && overlaps(TURKEY_X + 8, TURKEY.width - 16, itemX - item.wPx / 2, item.wPx)
          && feetY > FIELD.groundY - item.hPx) {
          events |= stumble();
          item.active = false; // the fence breaks: one obstacle, one hit, never a death loop.
        }
      }
    }

    // --- pursuers ---
    const farmerEvents = farmer.update(dt, {
      turkeySpeedMps: turkeySpeed,
      tucked: player.tucked,
      tuckSeconds: player.tuckT,
      nearHide: state.nearHide !== null,
      turkeyOnGround: player.onGround,
    });
    if (farmerEvents & EVENT_OVERSHOOT) {
      state.bonus += OVERSHOOT.points;
      burstFeathers(TURKEY_X - 60, FIELD.groundY - 60, 8);
      events |= EVENT_OVERSHOOT;
    }
    if (farmerEvents & EVENT_DODGED) events |= EVENT_DODGED;
    if (farmerEvents & EVENT_LUNGE) events |= EVENT_LUNGE;
    if (farmerEvents & EVENT_CAUGHT) {
      if (demo) {
        farmer.gapM = 20;
        farmer.state = 'chase';
      } else {
        state.over = true;
        state.caught = true;
        events |= EVENT_CAUGHT;
      }
    }
    for (const dog of dogs) {
      const dogEvents = dog.update(dt, { turkeyM: state.distanceM, tucked: player.tucked, turkeyY: player.y });
      if (dogEvents & EVENT_BARK) {
        farmer.gapM = Math.max(0.5, farmer.gapM - FARMER.dogBarkGainM);
        if (player.stumbleT <= 0) player.stumbleT = 0.4;
        burstFeathers(TURKEY_X + 32, FIELD.groundY - 40, 4);
        events |= EVENT_BARK | EVENT_STUMBLE;
      }
    }
    for (const chef of chefs) {
      chef.update(dt, {
        turkeyM: state.distanceM,
        throwCleaver: (anchorM) => spawnItem(KIND_CLEAVER, anchorM, { speedMps: -20 }),
      });
    }

    // --- feathers drift ---
    for (const feather of feathers) {
      if (!feather.active) continue;
      feather.life -= dt;
      feather.x += feather.vx * dt;
      feather.y += feather.vy * dt;
      feather.vy += 300 * dt;
      if (feather.life <= 0 || feather.y > FIELD.groundY + 10) feather.active = false;
    }

    // --- the escape: 1,000 m, out the kitchen back door ---
    if (!state.over && state.distanceM >= GOAL_M) {
      state.over = true;
      state.escaped = true;
      state.bonus += ESCAPE_BONUS;
      state.score = Math.floor(state.distanceM) + state.bonus;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
