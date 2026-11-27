// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Everything is
// drawn with canvas shapes in a coherent autumn palette: a sunset farmyard,
// a dark barn, a fiery kitchen, and a cool pine forest for the escape.
// Text that holds a number is rebuilt only when the number changes, so a
// frame allocates nothing.

import { FIELD, GOAL_M, PALETTE, PX_PER_M, TURKEY_X, ZONES } from './config.js';
import {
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
  PATCH_LENGTH_M,
} from './hazards.js';
import {
  FARMER_CAUGHT,
  FARMER_LUNGE,
  FARMER_POUNCE,
  FARMER_SEARCH,
  FARMER_TELEGRAPH,
  FARMER_TRIPPED,
} from './farmer.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distLabel = cachedLabel('');
  const gapLabel = cachedLabel('FARMER ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${PALETTE_FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  const PALETTE_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  function zoneOf(state) {
    return ZONES[state.zoneIndex];
  }

  /** Sky, sun, parallax hills and ground for the current zone. Escaped, the
   * kitchen gives way to the cool pine forest through the back door. */
  function drawBackdrop(state) {
    if (state.escaped) {
      const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
      gradient.addColorStop(0, '#2e4a6b');
      gradient.addColorStop(1, '#7a9bb5');
      context.fillStyle = gradient;
      context.fillRect(0, 0, FIELD.width, FIELD.groundY);
      context.fillStyle = '#fdf6e3';
      context.beginPath();
      context.arc(1050, 130, 46, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#1e3a2f';
      context.beginPath();
      context.moveTo(0, FIELD.groundY);
      for (let x = 0; x <= FIELD.width; x += 16) {
        const m = state.distanceM + x / PX_PER_M;
        context.lineTo(x, FIELD.groundY - 110 - Math.sin(m * 0.09) * 30);
      }
      context.lineTo(FIELD.width, FIELD.groundY);
      context.closePath();
      context.fill();
      context.fillStyle = '#2f5d43';
      for (let x = 30; x < FIELD.width; x += 90) {
        const h = 90 + ((x * 7) % 50);
        context.beginPath();
        context.moveTo(x - 26, FIELD.groundY);
        context.lineTo(x, FIELD.groundY - h);
        context.lineTo(x + 26, FIELD.groundY);
        context.closePath();
        context.fill();
      }
      context.fillStyle = '#3f7a52';
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = '#2f5d43';
      context.fillRect(0, FIELD.groundY, FIELD.width, 6);
      return;
    }
    const zone = zoneOf(state);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, zone.sky[0]);
    gradient.addColorStop(1, zone.sky[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low autumn sun (kitchen: oven glow instead).
    context.fillStyle = state.zoneIndex === 2 ? '#ffb347' : '#ffd97a';
    context.beginPath();
    context.arc(1050, 130, 52, 0, Math.PI * 2);
    context.fill();
    // Clouds drifting on a slow parallax, and (farmyard only) a red barn
    // silhouette on the horizon — the sky is never an empty flat wash.
    // The barn and kitchen are indoors, so they get no clouds.
    if (state.zoneIndex === 0) {
      context.fillStyle = 'rgba(253,246,227,0.55)';
      for (let i = 0; i < 3; i += 1) {
        const cx = (((i * 520 - state.distanceM * 8) % 1500) + 1500) % 1500 - 110;
        const cy = 96 + i * 62;
        context.beginPath();
        context.ellipse(cx, cy, 64, 20, 0, 0, Math.PI * 2);
        context.ellipse(cx + 44, cy + 8, 48, 16, 0, 0, Math.PI * 2);
        context.ellipse(cx - 46, cy + 9, 42, 14, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (state.zoneIndex === 0) {
      for (let i = 0; i < 2; i += 1) {
        const bx = (((i * 760 - state.distanceM * 13) % 1500) + 1500) % 1500 - 120;
        const by = FIELD.groundY - 96;
        context.fillStyle = '#8c3a22';
        context.fillRect(bx, by, 110, 70);
        context.beginPath();
        context.moveTo(bx - 8, by);
        context.lineTo(bx + 55, by - 42);
        context.lineTo(bx + 118, by);
        context.closePath();
        context.fill();
        context.fillStyle = '#fdf6e3';
        context.fillRect(bx + 44, by + 34, 22, 36);
      }
    }
    // Parallax hills: two sine ridges scrolling at different rates.
    context.fillStyle = zone.hills;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 16) {
      const m = state.distanceM + x / PX_PER_M;
      context.lineTo(x, FIELD.groundY - 90 - Math.sin(m * 0.11) * 34 - Math.sin(m * 0.031) * 22);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // Ground.
    context.fillStyle = zone.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = zone.groundDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    // Zone flavour on the ground: fence posts, barn planks, kitchen tiles.
    context.fillStyle = zone.groundDark;
    if (state.zoneIndex === 0) {
      for (let x = 40 - ((state.distanceM * PX_PER_M) % 120); x < FIELD.width; x += 120) {
        context.fillRect(x, FIELD.groundY - 58, 8, 58);
      }
      context.fillRect(0, FIELD.groundY - 46, FIELD.width, 6);
    } else if (state.zoneIndex === 1) {
      for (let x = 0; x < FIELD.width; x += 64) {
        context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
      }
    } else {
      for (let x = 0; x < FIELD.width; x += 80) {
        context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
      }
      context.fillRect(0, FIELD.groundY + 40, FIELD.width, 3);
    }
  }

  function drawCorn(item, itemX) {
    const y = FIELD.groundY - (item.arc ? 74 : 22);
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.ellipse(itemX + 12, y + 12, 7, 13, 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(itemX + 12, y + 12, 9, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a521';
    context.fillRect(itemX + 9, y + 4, 2, 16);
    context.fillRect(itemX + 13, y + 4, 2, 16);
  }

  function drawFence(itemX) {
    context.fillStyle = '#7a4a26';
    context.fillRect(itemX - 13, FIELD.groundY - 46, 26, 46);
    context.fillRect(itemX - 13, FIELD.groundY - 46, 26, 8);
    context.fillRect(itemX - 13, FIELD.groundY - 26, 26, 6);
  }

  function drawWheelbarrow(itemX) {
    context.fillStyle = '#5a4632';
    context.beginPath();
    context.arc(itemX, FIELD.groundY - 12, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8a5a2c';
    context.beginPath();
    context.moveTo(itemX - 30, FIELD.groundY - 52);
    context.lineTo(itemX + 30, FIELD.groundY - 52);
    context.lineTo(itemX + 18, FIELD.groundY - 18);
    context.lineTo(itemX - 18, FIELD.groundY - 18);
    context.closePath();
    context.fill();
    context.fillStyle = '#e8a33c';
    context.fillRect(itemX - 22, FIELD.groundY - 58, 44, 8);
  }

  function drawPatch(item, itemX, color) {
    const halfLenPx = (PATCH_LENGTH_M[item.kind] / 2) * PX_PER_M;
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(itemX, FIELD.groundY + 22, halfLenPx, 16, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawHaybale(itemX) {
    context.fillStyle = '#d9a521';
    context.fillRect(itemX - 39, FIELD.groundY - 60, 78, 60);
    context.fillStyle = '#b8891a';
    context.fillRect(itemX - 39, FIELD.groundY - 60, 78, 10);
    context.fillRect(itemX - 39, FIELD.groundY - 32, 78, 6);
    context.fillStyle = '#e8c33c';
    context.fillRect(itemX - 30, FIELD.groundY - 52, 60, 4);
  }

  function drawFork(item, itemX, elapsed) {
    const angle = Math.sin(elapsed * 2.2) * 0.55;
    const pivotY = FIELD.groundY - 260;
    // A short beam the fork hangs from, so it reads as a barn pitchfork.
    context.fillStyle = '#4a2c14';
    context.fillRect(itemX - 36, pivotY - 5, 72, 10);
    context.save();
    context.translate(itemX, pivotY);
    context.rotate(angle);
    context.fillStyle = '#8a6a42';
    context.fillRect(-4, 0, 8, 164);
    context.fillStyle = PALETTE.knife;
    for (let t = -1; t <= 1; t += 1) {
      context.beginPath();
      context.moveTo(t * 10 - 3, 164);
      context.lineTo(t * 10 + 3, 164);
      context.lineTo(t * 10, 194);
      context.closePath();
      context.fill();
    }
    context.restore();
  }

  function drawOven(item, itemX) {
    // A low oven body (54 px); the flame jet above it only during a burst.
    context.fillStyle = '#3a3a3f';
    context.fillRect(itemX - 40, FIELD.groundY - 54, 80, 54);
    context.fillStyle = '#232327';
    context.fillRect(itemX - 30, FIELD.groundY - 44, 60, 30);
    context.fillStyle = item.state === 'burst' ? '#ff7a1a' : '#571b16';
    context.fillRect(itemX - 30, FIELD.groundY - 44, 60, 30);
    context.fillStyle = '#d7dce3';
    context.fillRect(itemX - 30, FIELD.groundY - 18, 60, 5);
    if (item.state === 'steam') {
      context.fillStyle = 'rgba(240,240,240,0.75)';
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(itemX - 20 + i * 20, FIELD.groundY - 68 - ((item.timer * 40) % 20), 8 + i * 2, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (item.state === 'burst') {
      context.fillStyle = '#ff9a2a';
      context.beginPath();
      context.moveTo(itemX - 30, FIELD.groundY - 54);
      context.lineTo(itemX - 12, FIELD.groundY - 150);
      context.lineTo(itemX + 4, FIELD.groundY - 54);
      context.closePath();
      context.fill();
      context.fillStyle = '#ffd23c';
      context.beginPath();
      context.moveTo(itemX - 8, FIELD.groundY - 54);
      context.lineTo(itemX + 8, FIELD.groundY - 130);
      context.lineTo(itemX + 24, FIELD.groundY - 54);
      context.closePath();
      context.fill();
    }
  }

  function drawBoard(itemX) {
    context.fillStyle = '#8a5a2c';
    context.fillRect(itemX - 28, FIELD.groundY - 60, 56, 14);
    context.fillRect(itemX - 24, FIELD.groundY - 46, 8, 46);
    context.fillRect(itemX + 16, FIELD.groundY - 46, 8, 46);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(itemX - 14, FIELD.groundY - 60);
    context.lineTo(itemX + 14, FIELD.groundY - 60);
    context.lineTo(itemX + 14, FIELD.groundY - 88);
    context.lineTo(itemX - 14, FIELD.groundY - 88);
    context.closePath();
    context.fill();
  }

  function drawTable(itemX) {
    context.fillStyle = '#a4713a';
    context.fillRect(itemX - 45, FIELD.groundY - 54, 90, 12);
    context.fillRect(itemX - 38, FIELD.groundY - 42, 10, 42);
    context.fillRect(itemX + 28, FIELD.groundY - 42, 10, 42);
    context.fillStyle = '#fdf6e3';
    context.fillRect(itemX - 28, FIELD.groundY - 64, 26, 10);
    context.fillStyle = '#e5534b';
    context.beginPath();
    context.arc(itemX + 22, FIELD.groundY - 62, 9, 0, Math.PI * 2);
    context.fill();
  }

  function drawCleaver(itemX) {
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(itemX, FIELD.groundY - 26);
    context.lineTo(itemX + 30, FIELD.groundY - 26);
    context.lineTo(itemX + 22, FIELD.groundY - 4);
    context.lineTo(itemX + 4, FIELD.groundY - 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(itemX - 8, FIELD.groundY - 22, 10, 8);
  }

  /** The nine hides: what the turkey pretends to be while tucked. */
  function drawHide(item, itemX) {
    const look = HIDES[item.hideIndex]?.look ?? 'haystack';
    if (look === 'haystack') {
      context.fillStyle = '#d9a521';
      context.beginPath();
      context.moveTo(itemX - 34, FIELD.groundY);
      context.lineTo(itemX - 18, FIELD.groundY - 66);
      context.lineTo(itemX + 18, FIELD.groundY - 66);
      context.lineTo(itemX + 34, FIELD.groundY);
      context.closePath();
      context.fill();
      context.fillStyle = '#b8891a';
      context.fillRect(itemX - 24, FIELD.groundY - 40, 48, 4);
      context.fillRect(itemX - 16, FIELD.groundY - 56, 32, 4);
    } else if (look === 'pumpkin') {
      context.fillStyle = '#e2703a';
      context.beginPath();
      context.arc(itemX, FIELD.groundY - 24, 30, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#c95a28';
      context.fillRect(itemX - 3, FIELD.groundY - 58, 6, 12);
      context.fillStyle = '#7d9b3f';
      context.fillRect(itemX - 14, FIELD.groundY - 56, 28, 5);
    } else if (look === 'feedsack' || look === 'grainsack') {
      context.fillStyle = '#c9b18a';
      context.beginPath();
      context.moveTo(itemX - 26, FIELD.groundY);
      context.lineTo(itemX - 20, FIELD.groundY - 52);
      context.lineTo(itemX + 20, FIELD.groundY - 52);
      context.lineTo(itemX + 26, FIELD.groundY);
      context.closePath();
      context.fill();
      context.fillStyle = '#a8895f';
      context.fillRect(itemX - 20, FIELD.groundY - 52, 40, 8);
      context.fillStyle = '#6e3f22';
      text('CORN', itemX, FIELD.groundY - 22, 16, '#6e3f22', 'center');
    } else if (look === 'cornbarrel') {
      context.fillStyle = '#8a5a2c';
      context.fillRect(itemX - 26, FIELD.groundY - 56, 52, 56);
      context.fillStyle = '#6e3f22';
      context.fillRect(itemX - 26, FIELD.groundY - 40, 52, 5);
      context.fillRect(itemX - 26, FIELD.groundY - 18, 52, 5);
      context.fillStyle = PALETTE.corn;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.ellipse(itemX + i * 16, FIELD.groundY - 60, 7, 10, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else if (look === 'plank') {
      context.fillStyle = '#8a5a2c';
      context.save();
      context.translate(itemX, FIELD.groundY);
      context.rotate(-0.5);
      context.fillRect(-8, -72, 16, 72);
      context.restore();
      context.fillStyle = '#6e3f22';
      context.fillRect(itemX - 34, FIELD.groundY - 8, 68, 8);
    } else if (look === 'pot') {
      context.fillStyle = '#4a4a52';
      context.beginPath();
      context.arc(itemX, FIELD.groundY, 34, Math.PI, 0);
      context.fill();
      context.fillStyle = '#2e2e33';
      context.fillRect(itemX - 34, FIELD.groundY - 6, 68, 6);
    } else if (look === 'servingtable') {
      drawTable(itemX);
    } else if (look === 'cloche') {
      context.fillStyle = '#c9ced6';
      context.beginPath();
      context.arc(itemX, FIELD.groundY, 36, Math.PI, 0);
      context.fill();
      context.fillStyle = '#8b93a3';
      context.beginPath();
      context.arc(itemX, FIELD.groundY - 36, 5, 0, Math.PI * 2);
      context.fill();
      context.fillRect(itemX - 40, FIELD.groundY - 4, 80, 4);
    }
  }

  function drawFeathers(state) {
    for (const feather of state.feathers) {
      if (!feather.active) continue;
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(feather.x, feather.y, 7, 4, feather.life * 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** The turkey: a big brown body under a five-feather tail fan, a tan head,
   * an orange beak and a red wattle. Tucked, only scared eyes peek out. */
  function drawTurkey(state) {
    const player = state.player;
    const cx = TURKEY_X + 32;
    const base = FIELD.groundY - player.y;
    const runPhase = state.elapsed * 14;
    const bob = player.onGround && !player.tucked && player.stumbleT <= 0 ? Math.sin(runPhase) * 3 : 0;
    if (player.tucked) {
      // Scared eyes peeking out of the hide.
      context.fillStyle = '#1c130c';
      context.beginPath();
      context.arc(cx - 8, base - 34, 4, 0, Math.PI * 2);
      context.arc(cx + 8, base - 34, 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fdf6e3';
      context.beginPath();
      context.arc(cx - 7, base - 35, 1.5, 0, Math.PI * 2);
      context.arc(cx + 9, base - 35, 1.5, 0, Math.PI * 2);
      context.fill();
      return;
    }
    const tilt = player.stumbleT > 0 ? -0.35 : player.onGround ? 0 : -0.12;
    context.save();
    context.translate(cx, base + bob);
    context.rotate(tilt);
    // Five tail feathers fanning up and back, each a rotated ellipse.
    for (let index = 0; index < 5; index += 1) {
      const angle = -2.25 + index * 0.32;
      const fx = -16 + Math.cos(angle) * 26;
      const fy = -16 + Math.sin(angle) * 26;
      context.fillStyle = PALETTE.tail[index % 3];
      context.save();
      context.translate(fx, fy);
      context.rotate(angle + Math.PI / 2);
      context.beginPath();
      context.ellipse(0, 0, 10, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body and belly.
    context.fillStyle = PALETTE.turkey;
    context.beginPath();
    context.ellipse(0, -22, 26, 26, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-2, -14, 16, 13, 0, 0, Math.PI * 2);
    context.fill();
    // Head: tan, with an orange beak, a red wattle and a black eye.
    context.fillStyle = '#d9a06b';
    context.beginPath();
    context.arc(24, -48, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(32, -51);
    context.lineTo(46, -47);
    context.lineTo(32, -43);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(30, -36, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1c130c';
    context.beginPath();
    context.arc(27, -50, 2.5, 0, Math.PI * 2);
    context.fill();
    // Legs: two short orange scissor strokes down to the ground (y=0).
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    const legSwing = player.onGround ? Math.sin(runPhase) * 8 : 4;
    context.beginPath();
    context.moveTo(-6, -4);
    context.lineTo(-6 + legSwing, 0);
    context.moveTo(6, -4);
    context.lineTo(6 - legSwing, 0);
    context.stroke();
    if (player.stumbleT > 0) {
      context.fillStyle = PALETTE.wattle;
      text('✕ ✕', 24, -66, 18, PALETTE.wattle, 'center');
    }
    context.restore();
  }

  /** The farmer: overalls, hat, pitchfork; `?` while searching, `!` lunging,
   * upside-down with kicking legs when tripped. His screen x is compressed
   * non-linearly (560 * (gap/60)^1.5) so he slides in from the left as he
   * closes in — visible through most of a run, right behind the turkey when
   * the gap is small, on top of it when he catches it. */
  function drawFarmer(state) {
    const farmer = state.farmer;
    const gap = Math.max(0, Math.min(90, farmer.gapM));
    const x = TURKEY_X + 32 - 30 - 560 * Math.pow(gap / 75, 1.5);
    if (x < -90) return;
    const base = FIELD.groundY;
    const tripped = farmer.state === FARMER_TRIPPED;
    const lunging = farmer.state === FARMER_LUNGE || farmer.state === FARMER_TELEGRAPH;
    context.save();
    context.translate(x, base);
    if (tripped) context.rotate(Math.PI);
    const bob = farmer.state === 'chase' ? Math.sin(state.elapsed * 12) * 2 : 0;
    context.translate(0, bob);
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 7;
    const swing = farmer.state === 'chase' ? Math.sin(state.elapsed * 12) * 10 : 0;
    context.beginPath();
    context.moveTo(-6, -34);
    context.lineTo(-6 + swing, 0);
    context.moveTo(6, -34);
    context.lineTo(6 - swing, 0);
    context.stroke();
    // Body: overalls + shirt.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(-16, -72, 32, 40);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-16, -72, 32, 16);
    // Head + hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(0, -84, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(-14, -96, 28, 6);
    context.fillRect(-9, -108, 18, 12);
    // Moustache.
    context.fillStyle = '#3a2a1a';
    context.fillRect(-8, -80, 16, 4);
    // Pitchfork, raised when lunging.
    context.strokeStyle = '#8a6a42';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(18, -70);
    context.lineTo(30, lunging ? -120 : -92);
    context.stroke();
    context.fillStyle = PALETTE.knife;
    context.fillRect(26, lunging ? -126 : -98, 3, 10);
    context.fillRect(31, lunging ? -126 : -98, 3, 10);
    context.restore();
    // Thought bubble: ? searching, ! lunging, stars when tripped.
    const bubbleY = base - 132;
    if (farmer.state === FARMER_SEARCH) {
      text('?', x + 30, bubbleY, 40, PALETTE.text, 'center');
    } else if (farmer.state === FARMER_TELEGRAPH || farmer.state === FARMER_POUNCE) {
      text('!', x + 30, bubbleY, 44, PALETTE.danger, 'center');
    } else if (tripped) {
      text('★ ★', x + 30, bubbleY, 22, PALETTE.corn, 'center');
    }
    // The red lunge line: the telegraph the player reads.
    if (farmer.state === FARMER_TELEGRAPH) {
      context.strokeStyle = PALETTE.danger;
      context.lineWidth = 3;
      context.setLineDash([10, 8]);
      context.beginPath();
      context.moveTo(x + 34, base - 40);
      context.lineTo(TURKEY_X + 20, base - 40);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawDog(state) {
    for (const dog of state.dogs) {
      if (!dog.active) continue;
      const x = TURKEY_X + (dog.m - state.distanceM) * PX_PER_M;
      if (x < -80 || x > FIELD.width + 80) continue;
      const base = FIELD.groundY;
      context.fillStyle = PALETTE.dog;
      context.beginPath();
      context.ellipse(x, base - 22, 26, 14, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(x + 24, base - 34, 11, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(x + 16, base - 42);
      context.lineTo(x + 20, base - 52);
      context.lineTo(x + 24, base - 42);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.dog;
      context.lineWidth = 4;
      const wag = Math.sin(state.elapsed * 16) * 6;
      context.beginPath();
      context.moveTo(x - 24, base - 26);
      context.lineTo(x - 34, base - 36 + wag);
      context.stroke();
      if (dog.barking) text('WOOF!', x + 30, base - 56, 22, PALETTE.text, 'center');
    }
  }

  function drawChef(state) {
    for (const chef of state.chefs) {
      if (!chef.active && !chef.windingUp) continue;
      const x = TURKEY_X + (chef.anchorM - state.distanceM) * PX_PER_M;
      if (x < -80 || x > FIELD.width + 80) continue;
      const base = FIELD.groundY;
      if (chef.windingUp > 0) {
        // Red dashed aim line: the throw is telegraphed 0.7 s ahead.
        context.strokeStyle = PALETTE.danger;
        context.lineWidth = 3;
        context.setLineDash([12, 9]);
        context.beginPath();
        context.moveTo(x - 10, base - 60);
        context.lineTo(TURKEY_X + 40, base - 14);
        context.stroke();
        context.setLineDash([]);
      }
      context.fillStyle = PALETTE.chefCoat;
      context.fillRect(x - 18, base - 78, 36, 78);
      context.fillStyle = PALETTE.farmerSkin;
      context.beginPath();
      context.arc(x, base - 88, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.chefHat;
      context.fillRect(x - 14, base - 108, 28, 10);
      context.beginPath();
      context.arc(x, base - 108, 14, Math.PI, 0);
      context.fill();
      context.fillStyle = PALETTE.knife;
      context.fillRect(x + (chef.windingUp > 0 ? 18 : 8), base - 84, 16, 6);
    }
  }

  function drawField(state) {
    drawBackdrop(state);
    for (const item of state.items) {
      if (!item.active) continue;
      const itemX = TURKEY_X + (item.m - state.distanceM) * PX_PER_M;
      if (itemX < -160 || itemX > FIELD.width + 160) continue;
      if (item.kind === KIND_CORN) drawCorn(item, itemX);
      else if (item.kind === KIND_FENCE) drawFence(itemX);
      else if (item.kind === KIND_WHEELBARROW) drawWheelbarrow(itemX);
      else if (item.kind === KIND_MUD) drawPatch(item, itemX, '#6b4a2f');
      else if (item.kind === KIND_OIL) drawPatch(item, itemX, '#2e2a26');
      else if (item.kind === KIND_BUTTER) drawPatch(item, itemX, '#f2d06b');
      else if (item.kind === KIND_HAYBALE) drawHaybale(itemX);
      else if (item.kind === KIND_FORK) drawFork(item, itemX, state.elapsed);
      else if (item.kind === KIND_OVEN) drawOven(item, itemX);
      else if (item.kind === KIND_BOARD) drawBoard(itemX);
      else if (item.kind === KIND_TABLE) drawTable(itemX);
      else if (item.kind === KIND_CLEAVER) drawCleaver(itemX);
      else if (item.kind === KIND_HIDE) drawHide(item, itemX);
    }
    drawDog(state);
    drawChef(state);
    drawFarmer(state);
    drawTurkey(state);
    drawFeathers(state);
  }

  /** HUD: score left, distance + progress centre, the farmer's gap right. */
  function drawHud(state) {
    context.fillStyle = 'rgba(20,14,8,0.55)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    const dist = Math.min(GOAL_M, Math.floor(state.distanceM));
    text(distLabel(dist) + ' / 1,000 m', FIELD.width / 2, 18, 28, PALETTE.text, 'center');
    // Progress bar with the three zone ticks.
    context.fillStyle = PALETTE.hudBar;
    context.fillRect(FIELD.width / 2 - 220, 50, 440, 8);
    context.fillStyle = PALETTE.good;
    context.fillRect(FIELD.width / 2 - 220, 50, 440 * (dist / GOAL_M), 8);
    context.fillStyle = PALETTE.text;
    for (const tick of [330, 660]) {
      context.fillRect(FIELD.width / 2 - 220 + 440 * (tick / GOAL_M) - 1, 46, 2, 16);
    }
    const gap = Math.max(0, Math.round(state.farmer.gapM));
    const gapColor = gap < 12 ? PALETTE.danger : gap < 25 ? PALETTE.corn : PALETTE.good;
    text(gapLabel(gap) + 'm BEHIND', FIELD.width - 24, 18, 28, gapColor, 'right');
    // Chase bar: full = safe, empty = caught.
    context.fillStyle = PALETTE.hudBar;
    context.fillRect(FIELD.width - 264, 50, 240, 8);
    context.fillStyle = gapColor;
    context.fillRect(FIELD.width - 264, 50, 240 * Math.min(1, gap / 60), 8);
    // Zone banner, briefly, on entering a zone.
    if (state.zoneBannerT > 0) {
      const zone = ZONES[state.zoneIndex];
      context.fillStyle = 'rgba(20,14,8,0.7)';
      context.fillRect(FIELD.width / 2 - 260, 84, 520, 44);
      text(zone.label, FIELD.width / 2, 94, 26, PALETTE.corn, 'center');
    }
    // Hide hint when a hide is near.
    if (state.nearHide !== null && !state.player.tucked && state.player.onGround) {
      const hide = HIDES[state.nearHide.hideIndex];
      if (hide) text(hide.label, FIELD.width / 2, FIELD.height - 44, 22, PALETTE.text, 'center');
    }
    if (state.player.tucked) {
      text('HIDDEN… wait for the lunge, then BOLT! (release DOWN)', FIELD.width / 2, FIELD.height - 44, 22, PALETTE.corn, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(x, y, PANEL.width, 5);
    context.fillRect(x, y + height - 5, PANEL.width, 5);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming — and YOU are the main course.',
    'Run 1,000 m: farmyard → barn → kitchen → the pine forest.',
    'Hold RIGHT to sprint, SPACE to jump, DOWN near a hide to tuck.',
    'When he lunges at your hide, he overshoots and trips!',
    'Dodge fences, ovens and cleavers. Corn is +10. The gap IS your life.',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits. The oven stays hot.'];
  const CAUGHT_LINES = ['', '', 'The farmer serves you on a silver platter.'];
  const ESCAPED_LINES = ['', '', 'Out the back door, into the pine forest. FREE!'];

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('TURKEY TUCK', TITLE_LINES, 'Press SPACE or click to run for it!');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    else if (screen === SCREEN_OVER && state.caught) {
      CAUGHT_LINES[0] = finalLabel(state.score);
      CAUGHT_LINES[1] = bestLabel(best);
      drawPanel('CAUGHT FOR DINNER!', CAUGHT_LINES, 'Press SPACE or click to run again');
    } else if (screen === SCREEN_OVER && state.escaped) {
      ESCAPED_LINES[0] = finalLabel(state.score);
      ESCAPED_LINES[1] = bestLabel(best);
      drawPanel('ESCAPED! Gobble gobble!', ESCAPED_LINES, 'Press SPACE or click to run again');
    }
    if (muted) text('MUTED (M)', FIELD.width - 24, FIELD.height - 40, 18, PALETTE.muted, 'right');
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
