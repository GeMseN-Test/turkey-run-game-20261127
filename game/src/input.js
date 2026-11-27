// Keyboard and pointer input. Held keys steer the turkey (Right = sprint,
// Left = brake, Down/Shift = tuck to hide); one-shot presses (jump, start,
// restart, pause, mute) are queued as bit flags and taken once by the loop, so
// a press between two frames is never lost and never counted twice.
// Mouse: click jumps during play and presses the big buttons on the menus.

export const ACTION_JUMP = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const TUCK = new Set(['ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let left = false;
  let right = false;
  let tuck = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (TUCK.has(event.code)) tuck = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (TUCK.has(event.code)) tuck = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    tuck = false;
  });
  target.addEventListener('pointerdown', (event) => {
    // A click on the canvas jumps; the menus read the same flag as "confirm".
    actions |= ACTION_JUMP | ACTION_CONFIRM;
    event.preventDefault();
  });

  return {
    sprint() {
      return right && !left;
    },
    brake() {
      return left && !right;
    },
    tuckHeld() {
      return tuck;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
