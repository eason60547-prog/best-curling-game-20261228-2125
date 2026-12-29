// Match state for Button & Broom: teams, ends, hammer, stones and scoring.
// Pure data plus small rules helpers; physics and drawing live elsewhere.

export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 64, right: 1216, top: 118, bottom: 612 };
export const HOUSE = { x: 1018, y: 365, radius: 118 };
export const HACK = { x: 150, y: 365 };
export const STONE_RADIUS = 17;
export const ENDS_IN_MATCH = 4;
export const STONES_PER_TEAM = 6;

export const TEAMS = [
  { id: "you", name: "YOU", club: "Harbour Reds", colour: "#c8102e", dark: "#7d0a1e", light: "#ff7a8a" },
  { id: "ai", name: "GRANITE", club: "Granite AI", colour: "#0e7c86", dark: "#084c53", light: "#63d2dc" },
];

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0,
    angle: Math.random() * Math.PI * 2,
    moving: false,
    live: true,
    thrown: false,
    fade: 1,
  };
}

export function createMatch() {
  return {
    phase: "title", // title | aim | sliding | aiAim | endScore | matchOver
    end: 1,
    hammer: 0, // team index holding last stone
    scores: [0, 0],
    endScores: [], // per-end [you, ai]
    stones: [],
    thrownCount: [0, 0],
    turn: 0,
    aim: { angle: 0, power: 0.52, curl: 1 },
    activeStone: null,
    brush: { x: 700, y: 300, down: false, sweeping: false },
    trail: [], // brush trail points {x, y, life}
    particles: [],
    message: "Welcome to the sheet",
    detail: "Click or press Enter to play",
    lastShot: "",
    shotClock: 0,
    aiTimer: 0,
    banner: null,
    time: 0,
    muted: false,
  };
}

// Who throws first in an end: the team without hammer.
export function firstThrower(match) {
  return 1 - match.hammer;
}

export function stonesLeft(match, team) {
  return STONES_PER_TEAM - match.thrownCount[team];
}

export function endFinished(match) {
  return match.thrownCount[0] >= STONES_PER_TEAM && match.thrownCount[1] >= STONES_PER_TEAM;
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return stone.live && distanceToButton(stone) <= HOUSE.radius + STONE_RADIUS;
}

// Curling scoring: only the team with the closest stone scores, one point
// for each of its stones nearer the button than the opponent's best.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse)
    .map((s) => ({ team: s.team, dist: distanceToButton(s) }))
    .sort((a, b) => a.dist - b.dist);
  if (counting.length === 0) return { team: -1, points: 0, counting };
  const winner = counting[0].team;
  let points = 0;
  for (const entry of counting) {
    if (entry.team !== winner) break;
    points += 1;
  }
  return { team: winner, points, counting };
}

// After an end the hammer passes to the team that did not score;
// a blank end keeps the hammer where it was.
export function nextHammer(match, result) {
  if (result.team === -1) return match.hammer;
  return 1 - result.team;
}

export function startEnd(match) {
  match.stones = [];
  match.thrownCount = [0, 0];
  match.activeStone = null;
  match.trail = [];
  match.particles = [];
  match.turn = firstThrower(match);
  match.phase = match.turn === 0 ? "aim" : "aiAim";
  match.aiTimer = 1.1;
  match.aim = { angle: 0, power: 0.52, curl: 1 };
  match.message = `End ${match.end} — ${TEAMS[match.turn].name} to throw`;
  match.detail = match.turn === 0
    ? "Move mouse to aim · wheel or W/S for weight · Q/E curl · click to release"
    : "Granite AI is reading the ice…";
}

export function resetMatch(match) {
  const fresh = createMatch();
  Object.assign(match, fresh);
  match.phase = "aim";
  startEnd(match);
}

// A believable mid-end picture for the title screen: both teams in the
// house, a guard out front, and a fresh brush trail curling in.
export function seedTitleScene(match) {
  match.end = 2;
  match.scores = [3, 2];
  match.endScores = [[2, 0], [1, 2]];
  match.hammer = 0;
  match.thrownCount = [4, 4];
  match.turn = 0;
  const placed = [
    [0, HOUSE.x - 8, HOUSE.y - 14],   // red shot stone near the button
    [1, HOUSE.x + 34, HOUSE.y + 30],  // teal second
    [0, HOUSE.x - 62, HOUSE.y + 44],  // red in the 8-foot
    [1, HOUSE.x + 72, HOUSE.y - 52],  // teal on the edge
    [1, HOUSE.x - 118, HOUSE.y - 6],  // teal guard in front
    [0, HOUSE.x - 205, HOUSE.y + 58], // red guard wide
    [1, HOUSE.x - 30, HOUSE.y - 88],  // teal top of house
    [0, HOUSE.x + 96, HOUSE.y + 66],  // red corner biter
  ];
  match.stones = placed.map(([team, x, y]) => {
    const s = makeStone(team, x, y);
    s.thrown = true;
    return s;
  });
  match.trail = [];
  for (let i = 0; i <= 46; i++) {
    const t = i / 46;
    match.trail.push({
      x: 560 + t * 400,
      y: 470 - Math.sin(t * Math.PI * 0.72) * 118 + t * 26,
      life: 0.25 + t * 0.75,
    });
  }
  match.brush.x = 892;
  match.brush.y = 466;
  match.brush.sweeping = true;
  match.message = "End 2 — reds counting one";
  match.detail = "Click or press Enter to play your match";
  match.lastShot = "Draw to the button!";
}
