// Stone physics: pebbled-ice friction, curl that bites as the stone slows,
// elastic stone-on-stone collisions for take-outs, and sweeping that
// polishes the ice ahead of the stone so it runs farther and straighter.

import { HOUSE, SHEET, STONE_RADIUS, distanceToButton } from "./state.js";

export const ICE_FRICTION = 58;      // px/s^2 of drag on unswept ice
export const SWEPT_FRICTION = 0.52; // fraction of drag while sweeping
export const MIN_SPEED = 150;       // softest release (a gentle guard)
export const MAX_SPEED = 560;       // heaviest release (a peel take-out)
export const STOP_SPEED = 4;

export function releaseSpeed(power) {
  return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.pow(power, 1.15);
}

// Roughly where an untouched stone of this weight would stop, used for the
// aim guide and the AI's shot planning.
export function stoppingDistance(speed) {
  return (speed * speed) / (2 * ICE_FRICTION);
}

export function weightLabel(power) {
  const speed = releaseSpeed(power);
  const stop = stoppingDistance(speed);
  const hackToHouse = HOUSE.x - 150;
  if (stop < hackToHouse - 260) return "Guard weight";
  if (stop < hackToHouse - 90) return "Draw weight";
  if (stop < hackToHouse + 130) return "Button weight";
  if (stop < hackToHouse + 330) return "Hack weight";
  return "Take-out weight";
}

// Advance every live stone by dt seconds. `sweep` says whether the brush is
// working the ice in front of the moving stone this frame.
export function stepStones(match, dt, sweep, events) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const stone of match.stones) {
      if (!stone.live || !stone.moving) continue;
      integrateStone(stone, h, sweep && stone === match.activeStone);
    }
    collideStones(match, events);
  }
  for (const stone of match.stones) {
    if (!stone.live) continue;
    if (stone.x > SHEET.right + 26 || stone.y < SHEET.top - 30 || stone.y > SHEET.bottom + 30) {
      stone.live = false;
      stone.moving = false;
      events.push({ type: "out", stone });
    }
  }
}

function integrateStone(stone, h, swept) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= STOP_SPEED) {
    stone.vx = 0; stone.vy = 0; stone.moving = false;
    return;
  }
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  // Curl: sideways pull grows as the stone slows, like a real turning stone.
  const curlPull = stone.spin * 30 * Math.max(0, 1 - speed / 620) * (swept ? 0.4 : 1);
  const drag = ICE_FRICTION * (swept ? SWEPT_FRICTION : 1);
  stone.vx += (-uy * curlPull - ux * drag) * h;
  stone.vy += (ux * curlPull - uy * drag) * h;
  stone.x += stone.vx * h;
  stone.y += stone.vy * h;
  stone.angle += stone.spin * h * 0.9;
  const newSpeed = Math.hypot(stone.vx, stone.vy);
  if (newSpeed <= STOP_SPEED) {
    stone.vx = 0; stone.vy = 0; stone.moving = false;
  }
}

// Equal-mass elastic collisions with a little energy loss: a centre hit
// drives the target straight back, a thin hit rolls both stones sideways.
function collideStones(match, events) {
  const stones = match.stones.filter((s) => s.live);
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue;
      const restitution = 0.94;
      const impulse = -(1 + restitution) * relNormal / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = Math.hypot(a.vx, a.vy) > STOP_SPEED;
      b.moving = Math.hypot(b.vx, b.vy) > STOP_SPEED;
      // A struck stone keeps a whisper of the shooter's turn.
      if (Math.abs(impulse) > 26) {
        const shooter = Math.hypot(a.vx, a.vy) < Math.hypot(b.vx, b.vy) ? a : b;
        const struck = shooter === a ? b : a;
        struck.spin = shooter.spin * 0.35;
        events.push({ type: "hit", stone: struck, shooter, strength: Math.abs(impulse) });
      }
    }
  }
}

export function anyMoving(match) {
  return match.stones.some((s) => s.live && s.moving);
}

// Simulate a hypothetical shot on a cloned stone set so the AI (and the aim
// guide) can see where a line and weight would finish. Returns the resting
// position of the thrown stone and how many stones it moved.
export function simulateShot(match, team, angle, power, curl) {
  const ghost = {
    stones: match.stones.filter((s) => s.live).map((s) => ({ ...s, moving: false, vx: 0, vy: 0 })),
    activeStone: null,
  };
  const thrown = {
    id: -1, team, x: 150, y: 365,
    vx: Math.cos(angle) * releaseSpeed(power),
    vy: Math.sin(angle) * releaseSpeed(power),
    spin: curl, angle: 0, moving: true, live: true, thrown: true, fade: 1,
  };
  ghost.stones.push(thrown);
  ghost.activeStone = thrown;
  const events = [];
  let guard = 0;
  while (anyMoving(ghost) && guard++ < 60 * 14) {
    stepStones(ghost, 1 / 60, false, events);
  }
  return {
    stone: thrown,
    stones: ghost.stones,
    hits: events.filter((e) => e.type === "hit").length,
    distToButton: distanceToButton(thrown),
  };
}
