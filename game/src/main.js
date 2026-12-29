// Button & Broom — game loop and turn flow.
// Title over a live sheet, alternating throws against the Granite AI,
// sweeping while a stone runs, end scoring, hammer passing, rematch.

import {
  TEAMS, createMatch, seedTitleScene, startEnd, resetMatch, makeStone,
  scoreEnd, nextHammer, endFinished, distanceToButton, inHouse,
  HOUSE, HACK, ENDS_IN_MATCH,
} from "./state.js";
import { stepStones, anyMoving, releaseSpeed } from "./physics.js";
import { planAiShot } from "./ai.js";
import { drawScene } from "./render.js";
import { attachInput } from "./input.js";
import {
  ensureAudio, setRumble, stoneClick, brushSwish, releaseWhoosh, scoreChime,
} from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const match = createMatch();
seedTitleScene(match);

let spaceHeld = false;
let shotHits = 0;
let shotTeam = 0;
let swishTimer = 0;

const actions = {
  primary() {
    ensureAudio();
    if (match.phase === "title" || match.phase === "matchOver") {
      resetMatch(match);
    } else if (match.phase === "aim") {
      releaseStone(0, match.aim);
    } else if (match.phase === "endScore") {
      advanceAfterEnd();
    }
  },
  spaceDown() {
    ensureAudio();
    spaceHeld = true;
    if (match.phase === "title" || match.phase === "matchOver" || match.phase === "endScore") {
      actions.primary();
    } else if (match.phase === "aim") {
      releaseStone(0, match.aim);
    }
  },
  spaceUp() { spaceHeld = false; },
  toggleMute() {
    match.muted = !match.muted;
    match.detail = match.muted ? "Sound off (M to unmute)" : "Sound on";
  },
  restart() {
    ensureAudio();
    resetMatch(match);
  },
};

const pollKeys = attachInput(canvas, match, actions);

function releaseStone(team, plan) {
  const stone = makeStone(team, HACK.x, HACK.y);
  const speed = releaseSpeed(plan.power);
  stone.vx = Math.cos(plan.angle) * speed;
  stone.vy = Math.sin(plan.angle) * speed;
  stone.spin = plan.curl;
  stone.moving = true;
  stone.thrown = true;
  match.stones.push(stone);
  match.activeStone = stone;
  match.thrownCount[team] += 1;
  match.turn = team;
  match.phase = "sliding";
  shotHits = 0;
  shotTeam = team;
  match.message = team === 0 ? "Stone away — sweep it home!" : "Granite delivers…";
  match.detail = team === 0
    ? "Hold mouse / Space and brush ahead of the stone to carry it farther"
    : "Watch the line — their sweepers are working";
  releaseWhoosh(match.muted);
}

function brushIsWorking() {
  const stone = match.activeStone;
  if (!stone || !stone.moving) return false;
  if (shotTeam === 1) {
    // AI sweepers ride in front of their stone in bursts.
    match.brush.x = stone.x + 64;
    match.brush.y = stone.y + Math.sin(match.time * 14) * 20;
    return Math.sin(match.time * 1.7) > -0.25;
  }
  if (!match.brush.down && !spaceHeld) return false;
  const dx = match.brush.x - stone.x;
  const dy = match.brush.y - stone.y;
  return dx > -30 && dx < 150 && Math.abs(dy) < 95;
}

function spawnIceSpray(x, y, count) {
  for (let i = 0; i < count; i++) {
    match.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 130,
      vy: (Math.random() - 0.5) * 130,
      size: 1.5 + Math.random() * 2.6,
      life: 0.7 + Math.random() * 0.5,
    });
  }
}

function finishShot() {
  const stone = match.activeStone;
  match.activeStone = null;
  match.brush.sweeping = false;
  match.lastShot = describeShot(stone);
  if (endFinished(match)) {
    settleEnd();
    return;
  }
  match.turn = 1 - shotTeam;
  if (match.turn === 0) {
    match.phase = "aim";
    match.aim = { angle: 0, power: 0.52, curl: 1 };
    match.message = `End ${match.end} — your stone`;
    match.detail = "Aim with mouse · wheel/W/S weight · Q/E curl · click to release";
  } else {
    match.phase = "aiAim";
    match.aiTimer = 1.15;
    match.message = `End ${match.end} — Granite to throw`;
    match.detail = "The AI skip is calling the shot…";
  }
}

function describeShot(stone) {
  if (!stone || !stone.live) return shotHits > 0 ? "Take-out — and out!" : "Through the house";
  const dist = distanceToButton(stone);
  if (shotHits > 0 && inHouse(stone)) return "Take-out! Still counting";
  if (shotHits > 0) return "Take-out!";
  if (dist < 26) return "On the button!";
  if (dist < 62) return "Drawn to the four-foot";
  if (inHouse(stone)) return "In the house";
  if (stone.x < HOUSE.x - 130 && Math.abs(stone.y - HOUSE.y) < 70) return "Guard is up";
  if (stone.x < HOUSE.x - 300) return "Short — hogged";
  return "Wide of the house";
}

function settleEnd() {
  const result = scoreEnd(match.stones);
  const pair = [0, 0];
  if (result.team >= 0) {
    pair[result.team] = result.points;
    match.scores[result.team] += result.points;
  }
  match.endScores.push(pair);
  const finishedEnd = match.end;
  const newHammer = nextHammer(match, result);
  match.phase = "endScore";
  const title = result.team === -1
    ? `End ${finishedEnd} blanked`
    : result.team === 0
      ? `You score ${result.points}!`
      : `Granite scores ${result.points}`;
  match.banner = {
    title,
    lines: [
      `End ${finishedEnd} of ${ENDS_IN_MATCH} complete`,
      `Match: YOU ${match.scores[0]} — ${match.scores[1]} GRANITE`,
      result.team === -1
        ? `${TEAMS[match.hammer].name} keeps the hammer`
        : `${TEAMS[newHammer].name} takes the hammer`,
    ],
    footer: finishedEnd >= ENDS_IN_MATCH ? "Click for the final result" : "Click for the next end",
  };
  match.hammer = newHammer;
  match.message = title;
  match.detail = "Counting stones are ringed in gold";
  scoreChime(result.team === 0, match.muted);
}

function advanceAfterEnd() {
  match.banner = null;
  if (match.end >= ENDS_IN_MATCH) {
    match.phase = "matchOver";
    match.message = "Match complete";
    match.detail = "Press Enter or click for a rematch";
    return;
  }
  match.end += 1;
  startEnd(match);
}

function updateAi(dt) {
  match.aiTimer -= dt;
  if (match.aiTimer > 0.55 && !match.aiPlan) {
    match.aiPlan = planAiShot(match);
    match.aim = { angle: match.aiPlan.angle, power: match.aiPlan.power, curl: match.aiPlan.curl };
    match.detail = `Call: ${match.aiPlan.call.label.toLowerCase()}`;
  }
  if (match.aiTimer <= 0 && match.aiPlan) {
    const plan = match.aiPlan;
    match.aiPlan = null;
    releaseStone(1, plan);
  }
}

function update(dt) {
  match.time += dt;
  pollKeys(dt);
  for (const point of match.trail) point.life = Math.max(0.12, point.life - dt * 0.045);
  match.particles = match.particles.filter((p) => {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4;
    return p.life > 0;
  });

  if (match.phase === "aiAim") updateAi(dt);

  if (match.phase === "sliding") {
    const sweeping = brushIsWorking();
    match.brush.sweeping = sweeping;
    if (sweeping && match.activeStone) {
      const stone = match.activeStone;
      const last = match.trail[match.trail.length - 1];
      if (!last || Math.hypot(match.brush.x - last.x, match.brush.y - last.y) > 16) {
        match.trail.push({ x: match.brush.x, y: match.brush.y, life: 1 });
        if (match.trail.length > 90) match.trail.shift();
      }
      spawnIceSpray(match.brush.x, match.brush.y + 8, 2);
      swishTimer -= dt;
      if (swishTimer <= 0) { brushSwish(match.muted); swishTimer = 0.22; }
      match.detail = "SWEEPING — ice polished, stone carries farther and straighter";
    }
    const events = [];
    stepStones(match, dt, sweeping, events);
    for (const event of events) {
      if (event.type === "hit") {
        shotHits += 1;
        stoneClick(event.strength, match.muted);
        spawnIceSpray(event.stone.x, event.stone.y, 10);
        match.lastShot = "Contact!";
      }
    }
    const active = match.activeStone;
    setRumble(active && active.moving ? Math.hypot(active.vx, active.vy) : 0, match.muted);
    if (!anyMoving(match)) {
      setRumble(0, match.muted);
      finishShot();
    }
  } else {
    setRumble(0, match.muted);
  }
}

// Screenshot-friendly deep links: real game states, still fully playable.
// #aim mid-end aiming, #sweep a stone running with the brush down,
// #score the end-scoring board over a finished house.
function applyHashScene() {
  const hash = window.location.hash;
  if (hash === "#aim") {
    match.phase = "aim";
    match.message = "End 2 — your stone";
    match.detail = "Aim with mouse · wheel/W/S weight · Q/E curl · click to release";
    match.aim = { angle: -0.055, power: 0.5, curl: 1 };
    match.brush.sweeping = false;
  } else if (hash === "#sweep") {
    match.phase = "sliding";
    match.turn = 0;
    shotTeam = 0;
    const stone = makeStone(0, 760, 398);
    stone.vx = 215; stone.vy = -26; stone.spin = 1;
    stone.moving = true; stone.thrown = true;
    match.stones.push(stone);
    match.activeStone = stone;
    match.brush.x = 838; match.brush.y = 372;
    match.brush.down = true; match.brush.sweeping = true;
    match.message = "Stone away — sweep it home!";
    match.detail = "SWEEPING — ice polished, stone carries farther and straighter";
    match.lastShot = "Draw weight";
  } else if (hash === "#score") {
    match.phase = "endScore";
    match.end = 3;
    match.thrownCount = [6, 6];
    match.scores = [5, 3];
    match.endScores = [[2, 0], [1, 2], [2, 1]];
    match.hammer = 1;
    match.banner = {
      title: "You score 2!",
      lines: ["End 3 of 4 complete", "Match: YOU 5 — 3 GRANITE", "GRANITE takes the hammer"],
      footer: "Click for the next end",
    };
    match.message = "You score 2!";
    match.detail = "Counting stones are ringed in gold";
    match.brush.sweeping = false;
  }
}
applyHashScene();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawScene(ctx, match);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
