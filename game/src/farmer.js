// The three pursuers of TURKEY TUCK. The farmer chases the whole 1,000 m and
// the gap to him is the game's only life; the dog patrols the barn and barks
// the turkey out; the chef throws cleavers in the kitchen. None of them draws
// anything — the renderer reads their public fields each frame.

import {
  EVENT_BARK,
  EVENT_CAUGHT,
  EVENT_DODGED,
  EVENT_LUNGE,
  EVENT_OVERSHOOT,
  FARMER,
} from './config.js';

export const FARMER_CHASE = 'chase';
export const FARMER_TELEGRAPH = 'telegraph';
export const FARMER_LUNGE = 'lunge';
export const FARMER_TRIPPED = 'tripped';
export const FARMER_SEARCH = 'search';
export const FARMER_POUNCE = 'pounce';
export const FARMER_CAUGHT = 'caught';

/** The farmer: runs a little faster than the turkey's base pace, so the gap
 * only grows when the turkey sprints, eats corn or baits him into a trip. */
export function createFarmer() {
  const farmer = {
    gapM: FARMER.startGapM,
    state: FARMER_CHASE,
    stateT: 0,
    reset() {
      farmer.gapM = FARMER.startGapM;
      farmer.state = FARMER_CHASE;
      farmer.stateT = 0;
    },
    /** view: { turkeySpeedMps, tucked, tuckSeconds, nearHide }. */
    update(dt, view) {
      let events = 0;
      const closing = (speed) => {
        farmer.gapM -= (speed - view.turkeySpeedMps) * dt;
      };
      if (farmer.state === FARMER_CAUGHT) return events;
      if (farmer.state === FARMER_TRIPPED) {
        // Flat on his back while the turkey bolts away: the gap grows freely.
        farmer.gapM += view.turkeySpeedMps * dt;
        farmer.stateT -= dt;
        if (farmer.stateT <= 0) farmer.state = FARMER_CHASE;
        return events;
      }
      if (farmer.state === FARMER_TELEGRAPH) {
        closing(FARMER.speed);
        farmer.stateT -= dt;
        if (farmer.stateT <= 0) {
          farmer.state = FARMER_LUNGE;
          farmer.stateT = FARMER.lungeSeconds;
          events |= EVENT_LUNGE;
        }
      } else if (farmer.state === FARMER_LUNGE) {
        closing(FARMER.speed + FARMER.lungeDashMps);
        farmer.stateT -= dt;
        // He reaches the hide: a tucked turkey makes him overshoot and trip.
        if (farmer.gapM <= 1.5) {
          if (view.tucked && view.nearHide) {
            farmer.state = FARMER_TRIPPED;
            farmer.stateT = 1.6;
            farmer.gapM = FARMER.safeGapM;
            events |= EVENT_OVERSHOOT;
          } else if (farmer.gapM <= 0) {
            farmer.state = FARMER_CAUGHT;
            events |= EVENT_CAUGHT;
          }
        }
        if (farmer.state === FARMER_LUNGE && farmer.stateT <= 0) {
          // Lunge spent: he grabbed air. A tucked turkey still wins the trip.
          if (view.tucked && view.nearHide) {
            farmer.state = FARMER_TRIPPED;
            farmer.stateT = 1.6;
            farmer.gapM = FARMER.safeGapM;
            events |= EVENT_OVERSHOOT;
          } else {
            farmer.gapM += 8;
            farmer.state = FARMER_CHASE;
            events |= EVENT_DODGED;
          }
        }
      } else if (farmer.state === FARMER_SEARCH) {
        // He walks up to the hide, suspicious. Untick and bolt before he pounces.
        if (!view.tucked) {
          farmer.gapM += 10;
          farmer.state = FARMER_CHASE;
          events |= EVENT_DODGED;
          return events;
        }
        farmer.gapM = Math.max(6, farmer.gapM - 3 * dt);
        if (farmer.gapM <= 6.5) {
          farmer.state = FARMER_POUNCE;
          farmer.stateT = 0.8;
        }
      } else if (farmer.state === FARMER_POUNCE) {
        farmer.stateT -= dt;
        if (!view.tucked) {
          farmer.gapM += 10;
          farmer.state = FARMER_CHASE;
          events |= EVENT_DODGED;
        } else if (farmer.stateT <= 0) {
          farmer.state = FARMER_CAUGHT;
          events |= EVENT_CAUGHT;
        }
      } else {
        closing(FARMER.speed);
        if (farmer.gapM <= 0) {
          farmer.state = FARMER_CAUGHT;
          events |= EVENT_CAUGHT;
        } else if (farmer.gapM <= FARMER.lungeRangeM && view.turkeyOnGround) {
          farmer.state = FARMER_TELEGRAPH;
          farmer.stateT = FARMER.lungeTelegraphSeconds;
        } else if (view.tucked && view.tuckSeconds > 2.2 && farmer.gapM > FARMER.lungeRangeM) {
          // Hiding too long while he is still far away: he gets suspicious.
          farmer.state = FARMER_SEARCH;
        }
      }
      return events;
    },
  };
  return farmer;
}

/** A barn dog, patrolling around its anchor. Close and untucked, it barks:
 * the farmer gains ground and the turkey stumbles. */
export function createDog(anchorM) {
  const dog = {
    anchorM,
    m: anchorM,
    phase: 0,
    cooldown: 0,
    barking: false,
    active: false,
    reset() {
      dog.m = anchorM;
      dog.phase = 0;
      dog.cooldown = 0;
      dog.barking = false;
      dog.active = false;
    },
    update(dt, view) {
      let events = 0;
      dog.phase += dt;
      // A slow patrol: ±4 m at most 1.6 m/s, so the turkey can time its jump.
      dog.m = anchorM + Math.sin(dog.phase * 0.4) * 4;
      dog.cooldown = Math.max(0, dog.cooldown - dt);
      dog.active = view.turkeyM > anchorM - 30 && view.turkeyM < anchorM + 12;
      dog.barking = false;
      // Jumping over the dog avoids the bark: only a turkey on the ground
      // (feet below 24 px) within 1.4 m gets barked at.
      if (dog.active && dog.cooldown <= 0 && !view.tucked && view.turkeyY < 24
        && Math.abs(dog.m - view.turkeyM) < 1.4) {
        dog.barking = true;
        dog.cooldown = 3;
        events |= EVENT_BARK;
      }
      return events;
    },
  };
  return dog;
}

/** A kitchen chef at a fixed spot. While the turkey is within 28 m ahead he
 * winds up (a red dashed aim line, 0.7 s) and throws a low cleaver at it. */
export function createChef(anchorM) {
  const chef = {
    anchorM,
    throwTimer: 2,
    windingUp: 0,
    active: false,
    done: false,
    reset() {
      chef.throwTimer = 2;
      chef.windingUp = 0;
      chef.active = false;
      chef.done = false;
    },
    /** view: { turkeyM, throwCleaver(anchorM) }. */
    update(dt, view) {
      let events = 0;
      chef.active = !chef.done && view.turkeyM > chef.anchorM - 28 && view.turkeyM < chef.anchorM + 5;
      if (view.turkeyM > chef.anchorM + 5) chef.done = true;
      if (!chef.active) {
        chef.windingUp = 0;
        return events;
      }
      if (chef.windingUp > 0) {
        chef.windingUp -= dt;
        if (chef.windingUp <= 0) view.throwCleaver(chef.anchorM);
        return events;
      }
      chef.throwTimer -= dt;
      if (chef.throwTimer <= 0) {
        chef.windingUp = 0.7;
        chef.throwTimer = 4;
      }
      return events;
    },
  };
  return chef;
}
