// Keyboard and mouse: aim with the pointer, weight with wheel or W/S,
// curl with Q/E, release with click or Space, sweep by holding the mouse
// (or Space) and working the brush in front of the running stone.

import { HACK, VIEW } from "./state.js";

export function attachInput(canvas, match, actions) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * VIEW.width,
      y: (event.clientY - rect.top) / rect.height * VIEW.height,
    };
  };

  canvas.addEventListener("pointermove", (event) => {
    const p = toGame(event);
    match.brush.x = p.x;
    match.brush.y = p.y;
    if (match.phase === "aim") aimAt(match, p);
  });

  canvas.addEventListener("pointerdown", (event) => {
    const p = toGame(event);
    match.brush.x = p.x;
    match.brush.y = p.y;
    match.brush.down = true;
    actions.primary();
  });

  window.addEventListener("pointerup", () => { match.brush.down = false; });

  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (match.phase !== "aim") return;
    match.aim.power = clamp(match.aim.power - Math.sign(event.deltaY) * 0.035, 0.05, 1);
  }, { passive: false });

  const held = new Set();
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    if (key === "enter") actions.primary();
    if (key === " ") actions.spaceDown();
    if (key === "q") match.aim.curl = -1;
    if (key === "e") match.aim.curl = 1;
    if (key === "m") actions.toggleMute();
    if (key === "r") actions.restart();
  });
  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    held.delete(key);
    if (key === " ") actions.spaceUp();
  });

  // Held keys nudge aim and weight smoothly each frame.
  return function pollKeys(dt) {
    if (match.phase !== "aim") return;
    if (held.has("a") || held.has("arrowleft")) match.aim.angle -= 0.14 * dt;
    if (held.has("d") || held.has("arrowright")) match.aim.angle += 0.14 * dt;
    if (held.has("w") || held.has("arrowup")) match.aim.power = clamp(match.aim.power + 0.45 * dt, 0.05, 1);
    if (held.has("s") || held.has("arrowdown")) match.aim.power = clamp(match.aim.power - 0.45 * dt, 0.05, 1);
    match.aim.angle = clamp(match.aim.angle, -0.3, 0.3);
  };
}

function aimAt(match, point) {
  const dx = Math.max(60, point.x - HACK.x);
  const dy = point.y - HACK.y;
  match.aim.angle = clamp(Math.atan2(dy, dx), -0.3, 0.3);
}

export function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}
