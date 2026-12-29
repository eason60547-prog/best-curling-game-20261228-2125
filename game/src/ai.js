// Granite AI skip: reads the house, picks a call (draw, guard, freeze or
// take-out), then searches line/weight/curl by simulating candidate shots
// and scoring the position each one leaves. Human-like error is added last.

import { HOUSE, HACK, inHouse, scoreEnd, stonesLeft } from "./state.js";
import { simulateShot } from "./physics.js";

const AI_TEAM = 1;

function opponentShotStone(match) {
  const theirs = match.stones
    .filter((s) => s.live && s.team === 0 && inHouse(s))
    .sort((a, b) => Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) - Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y));
  return theirs[0] || null;
}

function myBestInHouse(match) {
  const mine = match.stones
    .filter((s) => s.live && s.team === AI_TEAM && inHouse(s))
    .sort((a, b) => Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) - Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y));
  return mine[0] || null;
}

// Decide the call the way a skip would, from the state of the end.
export function chooseCall(match) {
  const theirs = opponentShotStone(match);
  const mine = myBestInHouse(match);
  const lastStone = stonesLeft(match, AI_TEAM) === 1;
  const iAmCounting = mine && (!theirs ||
    Math.hypot(mine.x - HOUSE.x, mine.y - HOUSE.y) < Math.hypot(theirs.x - HOUSE.x, theirs.y - HOUSE.y));
  if (theirs && !iAmCounting) {
    // Behind in the house: hit their shot stone if it is reachable.
    const guardInWay = match.stones.some((s) =>
      s.live && s.team === 0 && s.x > HOUSE.x - 300 && s.x < theirs.x - 40 &&
      Math.abs(s.y - theirs.y) < 46);
    if (!guardInWay) return { kind: "takeout", target: theirs, label: "Take-out called" };
    return { kind: "draw", target: null, label: "Draw around the guard" };
  }
  if (iAmCounting && !lastStone) {
    return { kind: "guard", target: mine, label: "Guard the shot stone" };
  }
  if (iAmCounting && lastStone) {
    return { kind: "draw", target: null, label: "Draw for another" };
  }
  return { kind: "draw", target: null, label: "Draw to the button" };
}

// Score a simulated resting position from the AI's point of view.
function judgePosition(match, sim, call) {
  const result = scoreEnd(sim.stones);
  let value = 0;
  if (result.team === AI_TEAM) value += 120 + result.points * 55;
  if (result.team === 0) value -= 120 + result.points * 55;
  if (sim.stone.live) value -= sim.distToButton * 0.55;
  else value -= 160;
  value += sim.hits * 6;
  if (call.kind === "guard" && sim.stone.live) {
    // A guard wants to sit in front of the house, centre-ish.
    const guardSpot = Math.hypot(sim.stone.x - (HOUSE.x - 205), sim.stone.y - HOUSE.y);
    value += Math.max(0, 90 - guardSpot * 0.7);
    if (inHouse(sim.stone)) value -= 25;
  }
  if (call.kind === "takeout") {
    const targetGone = !sim.stones.some((s) => s.id === call.target.id && s.live && inHouse(s));
    if (targetGone) value += 70;
  }
  return value;
}

export function planAiShot(match) {
  const call = chooseCall(match);
  let best = null;
  const angles = [];
  for (let a = -0.16; a <= 0.161; a += 0.02) angles.push(a);
  const powers = call.kind === "takeout"
    ? [0.78, 0.86, 0.94, 1.0]
    : call.kind === "guard"
      ? [0.34, 0.4, 0.46, 0.52]
      : [0.46, 0.52, 0.58, 0.64, 0.7];
  for (const curl of [-1, 1]) {
    for (const angle of angles) {
      for (const power of powers) {
        const sim = simulateShot(match, AI_TEAM, angle, power, curl);
        const value = judgePosition(match, sim, call);
        if (!best || value > best.value) best = { angle, power, curl, value, call };
      }
    }
  }
  // The skip is good, not perfect: a touch of line and weight error.
  const err = () => (Math.random() + Math.random() - 1);
  best.angle += err() * 0.006;
  best.power = Math.min(1, Math.max(0.12, best.power + err() * 0.018));
  return best;
}

export function aiAimPoint(plan) {
  return {
    x: HACK.x + Math.cos(plan.angle) * 420,
    y: HACK.y + Math.sin(plan.angle) * 420,
  };
}
