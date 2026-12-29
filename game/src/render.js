// All drawing for Button & Broom: pebbled ice, the house, shaded granite
// stones with coloured handles, the brush and its trail, aim guide, and a
// scoreboard in the sport's own spirit (end, hammer, stones, running score).

import { HOUSE, HACK, SHEET, STONE_RADIUS, TEAMS, ENDS_IN_MATCH, STONES_PER_TEAM, inHouse, scoreEnd } from "./state.js";
import { releaseSpeed, stoppingDistance, weightLabel } from "./physics.js";

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

// Deterministic speckle so the ice pebble does not shimmer between frames.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function drawScene(ctx, match) {
  drawArena(ctx, match);
  drawSheet(ctx, match);
  drawBrushTrail(ctx, match);
  if (match.phase === "aim" || match.phase === "aiAim") drawAimGuide(ctx, match);
  drawStones(ctx, match);
  if (match.phase === "sliding" || match.phase === "title") drawBrush(ctx, match);
  drawParticles(ctx, match);
  drawScoreboard(ctx, match);
  drawBottomBar(ctx, match);
  if (match.phase === "title") drawTitle(ctx, match);
  if (match.phase === "endScore") drawEndScore(ctx, match);
  if (match.phase === "matchOver") drawMatchOver(ctx, match);
}

function drawArena(ctx, match) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, "#12283d");
  grad.addColorStop(1, "#08131f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // Arena boards with club banners along the top.
  ctx.fillStyle = "#0d1d2d";
  ctx.fillRect(0, 0, 1280, 96);
  ctx.fillStyle = "rgba(140,190,225,.16)";
  for (let x = 24; x < 1280; x += 86) ctx.fillRect(x, 0, 2, 96);
}

function drawSheet(ctx, match) {
  const { left, right, top, bottom } = SHEET;
  // Ice base with a soft sheen running down the sheet.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, "#dceef7");
  ice.addColorStop(0.45, "#eef7fc");
  ice.addColorStop(1, "#d7e9f4");
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 18);
  ctx.fillStyle = "#9fc3d9";
  ctx.fill();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();
  // Pebble speckle.
  const rand = seededRandom(20261229);
  for (let i = 0; i < 2600; i++) {
    const x = left + rand() * (right - left);
    const y = top + rand() * (bottom - top);
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.5)" : "rgba(150,185,210,.35)";
    ctx.fillRect(x, y, 2, 2);
  }
  // Skate-scuff arcs near the house.
  ctx.strokeStyle = "rgba(160,195,220,.35)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.arc(HOUSE.x + (rand() - 0.5) * 340, HOUSE.y + (rand() - 0.5) * 300,
      30 + rand() * 90, rand() * 6.28, rand() * 2 + 0.4);
    ctx.stroke();
  }
  drawHouse(ctx);
  drawSheetLines(ctx);
  ctx.restore();
  // Sheet edge boards.
  ctx.strokeStyle = "#5f87a3";
  ctx.lineWidth = 3;
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.stroke();
  // Hack at the delivery end.
  ctx.fillStyle = "#33566e";
  roundRect(ctx, HACK.x - 26, HACK.y - 30, 16, 60, 5);
  ctx.fill();
  ctx.fillStyle = "#e8f3fa";
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("HACK", HACK.x - 18, HACK.y + 52);
}

function drawHouse(ctx) {
  const rings = [
    { r: HOUSE.radius, fill: "#2b6cb0" },        // 12-foot blue
    { r: HOUSE.radius * 0.75, fill: "#f4fafd" }, // 8-foot white
    { r: HOUSE.radius * 0.5, fill: "#c8102e" },  // 4-foot red
    { r: HOUSE.radius * 0.25, fill: "#f4fafd" }, // button white
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,50,75,.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#17324a";
  ctx.fill();
  ctx.fillStyle = "rgba(23,50,74,.75)";
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("HOUSE", HOUSE.x, HOUSE.y - HOUSE.radius - 12);
}

function drawSheetLines(ctx) {
  const { left, right, top, bottom } = SHEET;
  ctx.strokeStyle = "rgba(43,108,176,.55)";
  ctx.lineWidth = 3;
  // Centre line down the sheet.
  ctx.beginPath(); ctx.moveTo(left + 8, HOUSE.y); ctx.lineTo(right - 8, HOUSE.y); ctx.stroke();
  // Tee line through the button, hog line in front of the house.
  ctx.strokeStyle = "rgba(200,16,46,.6)";
  ctx.beginPath(); ctx.moveTo(HOUSE.x, top + 6); ctx.lineTo(HOUSE.x, bottom - 6); ctx.stroke();
  ctx.strokeStyle = "rgba(43,108,176,.8)";
  ctx.lineWidth = 7;
  const hogX = HOUSE.x - 300;
  ctx.beginPath(); ctx.moveTo(hogX, top + 6); ctx.lineTo(hogX, bottom - 6); ctx.stroke();
  ctx.fillStyle = "rgba(23,50,74,.8)";
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = "center";
  ctx.save();
  ctx.translate(hogX - 14, HOUSE.y);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("HOG LINE", 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(HOUSE.x + 16, HOUSE.y + 120);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("TEE LINE", 0, 0);
  ctx.restore();
  // Back line behind the house.
  ctx.strokeStyle = "rgba(200,16,46,.45)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(HOUSE.x + 150, top + 6); ctx.lineTo(HOUSE.x + 150, bottom - 6); ctx.stroke();
}

function drawBrushTrail(ctx, match) {
  if (match.trail.length < 2) return;
  // Polished lane the brush has worked: pale, glossy, fading behind.
  for (let i = 1; i < match.trail.length; i++) {
    const a = match.trail[i - 1];
    const b = match.trail[i];
    ctx.strokeStyle = `rgba(255,255,255,${0.34 * b.life})`;
    ctx.lineWidth = 30 * b.life + 6;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 1; i < match.trail.length; i++) {
    const a = match.trail[i - 1];
    const b = match.trail[i];
    ctx.strokeStyle = `rgba(120,180,220,${0.5 * b.life})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 13); ctx.lineTo(b.x, b.y - 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a.x, a.y + 13); ctx.lineTo(b.x, b.y + 13); ctx.stroke();
  }
}

function drawAimGuide(ctx, match) {
  const { angle, power, curl } = match.aim;
  const speed = releaseSpeed(power);
  const stop = Math.min(stoppingDistance(speed), 1120);
  // Dotted predicted line, bending with the chosen curl.
  ctx.save();
  for (let d = 34; d < stop; d += 26) {
    const bend = curl * 0.00011 * d * d;
    const x = HACK.x + Math.cos(angle) * d - Math.sin(angle) * bend;
    const y = HACK.y + Math.sin(angle) * d + Math.cos(angle) * bend;
    const fade = 1 - d / (stop + 120);
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = match.turn === 0
      ? `rgba(200,16,46,${0.25 + fade * 0.6})`
      : `rgba(14,124,134,${0.25 + fade * 0.6})`;
    ctx.fill();
  }
  // Resting marker: where this weight would stop untouched.
  const bendEnd = curl * 0.00011 * stop * stop;
  const ex = HACK.x + Math.cos(angle) * stop - Math.sin(angle) * bendEnd;
  const ey = HACK.y + Math.sin(angle) * stop + Math.cos(angle) * bendEnd;
  ctx.strokeStyle = "rgba(23,50,74,.85)";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ex, ey, STONE_RADIUS, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ex - 9, ey); ctx.lineTo(ex + 9, ey);
  ctx.moveTo(ex, ey - 9); ctx.lineTo(ex, ey + 9);
  ctx.stroke();
  ctx.restore();
  drawStoneAt(ctx, match.turn, HACK.x, HACK.y, 0.35, 1);
  drawPowerMeter(ctx, match);
}

function drawPowerMeter(ctx, match) {
  const x = 84, y = 470, w = 190, h = 20;
  panel(ctx, x - 12, y - 40, w + 24, 114, 0.88);
  ctx.fillStyle = "#dceef7";
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("WEIGHT", x, y - 16);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  roundRect(ctx, x, y, w, h, 6); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#3fa7d6");
  grad.addColorStop(0.55, "#ffd166");
  grad.addColorStop(1, "#ef476f");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(10, w * match.aim.power), h, 6); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(weightLabel(match.aim.power), x, y + 44);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = "#b9d6e8";
  const curlText = match.aim.curl > 0 ? "Curl: in-turn ↷ (Q/E)" : "Curl: out-turn ↶ (Q/E)";
  ctx.fillText(match.turn === 0 ? curlText : "Granite is aiming…", x, y + 66);
}

function drawStones(ctx, match) {
  const sorted = [...match.stones].filter((s) => s.live).sort((a, b) => a.y - b.y);
  // Highlight the counting stones once stones are at rest in the house.
  const result = scoreEnd(match.stones);
  const countingIds = new Set();
  if (result.team >= 0 && match.phase !== "sliding") {
    let seen = 0;
    for (const entry of result.counting) {
      if (entry.team !== result.team) break;
      seen += 1;
    }
    const winners = match.stones
      .filter((s) => s.team === result.team && inHouse(s))
      .sort((a, b) => Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) - Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y))
      .slice(0, seen);
    for (const s of winners) countingIds.add(s.id);
  }
  for (const stone of sorted) {
    if (countingIds.has(stone.id)) {
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, STONE_RADIUS + 7 + Math.sin(match.time * 3) * 1.6, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,209,102,.95)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    drawStoneAt(ctx, stone.team, stone.x, stone.y, stone.angle, stone.fade);
  }
}

export function drawStoneAt(ctx, team, x, y, angle, alpha) {
  const t = TEAMS[team];
  ctx.save();
  ctx.globalAlpha = alpha;
  // Soft shadow on the ice.
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 8, STONE_RADIUS + 2, STONE_RADIUS * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(30,60,85,.28)";
  ctx.fill();
  // Granite body with a running band.
  const body = ctx.createRadialGradient(x - 6, y - 7, 3, x, y, STONE_RADIUS + 2);
  body.addColorStop(0, "#f2f5f7");
  body.addColorStop(0.55, "#c3ccd2");
  body.addColorStop(1, "#7e8b94");
  ctx.beginPath(); ctx.arc(x, y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = "rgba(40,60,75,.55)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, STONE_RADIUS - 4.5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(90,110,125,.65)"; ctx.lineWidth = 3; ctx.stroke();
  // Coloured handle, turned by the stone's rotation.
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = t.dark;
  roundRect(ctx, -13, -4.5, 26, 9, 4.5); ctx.fill();
  const handle = ctx.createLinearGradient(0, -6, 0, 6);
  handle.addColorStop(0, t.light);
  handle.addColorStop(0.5, t.colour);
  handle.addColorStop(1, t.dark);
  ctx.fillStyle = handle;
  roundRect(ctx, -13, -6.5, 26, 10, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = "#e8eef2"; ctx.fill();
  ctx.strokeStyle = "rgba(40,60,75,.5)"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}

function drawBrush(ctx, match) {
  const { x, y, sweeping } = match.brush;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  // Broom head working the ice.
  ctx.fillStyle = "rgba(30,60,85,.25)";
  ctx.beginPath(); ctx.ellipse(4, 10, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
  const head = ctx.createLinearGradient(0, -12, 0, 12);
  head.addColorStop(0, "#ffd166");
  head.addColorStop(1, "#e08e2b");
  ctx.fillStyle = head;
  roundRect(ctx, -30, -11, 60, 22, 8); ctx.fill();
  ctx.strokeStyle = "#8a5a17"; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "rgba(138,90,23,.7)"; ctx.lineWidth = 1.4;
  for (let i = -24; i <= 24; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, -9); ctx.lineTo(i + (sweeping ? 5 : 0), 9); ctx.stroke();
  }
  // Handle angling up off the sheet.
  ctx.strokeStyle = "#6b4a2a"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(58, -86); ctx.stroke();
  ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(58, -86); ctx.stroke();
  ctx.restore();
  if (sweeping) {
    ctx.fillStyle = "rgba(23,50,74,.9)";
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("SWEEP!", x, y - 34);
  }
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${p.life * 0.85})`;
    ctx.fill();
  }
}

function drawScoreboard(ctx, match) {
  panel(ctx, 24, 14, 1232, 82, 0.92);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText("BUTTON & BROOM", 44, 48);
  ctx.fillStyle = "#b9d6e8";
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText("a curling duel on fresh pebble", 44, 74);

  // End indicator.
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`END ${Math.min(match.end, ENDS_IN_MATCH)} / ${ENDS_IN_MATCH}`, 470, 52);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = "#b9d6e8";
  ctx.fillText("six stones each · closest counts", 470, 76);

  drawTeamScore(ctx, match, 0, 620);
  drawTeamScore(ctx, match, 1, 905);
}

function drawTeamScore(ctx, match, team, x) {
  const t = TEAMS[team];
  const isTurn = (match.phase === "aim" && team === 0) ||
    (match.phase === "aiAim" && team === 1) ||
    (match.phase === "sliding" && match.turn === team);
  if (isTurn) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.5;
    roundRect(ctx, x - 14, 22, 252, 66, 10); ctx.stroke();
  }
  drawStoneAt(ctx, team, x + 16, 46, 0.3, 1);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText(t.name, x + 42, 54);
  ctx.font = `800 34px ${FONT}`;
  ctx.fillStyle = t.light;
  ctx.fillText(String(match.scores[team]), x + 176, 56);
  // Hammer marker: last stone of the end.
  if (match.hammer === team) {
    ctx.fillStyle = "#ffd166";
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText("⚒ HAMMER", x + 42, 78);
  } else {
    ctx.fillStyle = "#8fb4cc";
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText("throws first", x + 42, 78);
  }
  // Stones remaining as little pips.
  const left = STONES_PER_TEAM - match.thrownCount[team];
  for (let i = 0; i < STONES_PER_TEAM; i++) {
    ctx.beginPath();
    ctx.arc(x + 150 + i * 15, 72, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? t.colour : "rgba(255,255,255,.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1; ctx.stroke();
  }
}

function drawBottomBar(ctx, match) {
  panel(ctx, 24, 628, 1232, 76, 0.92);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText(match.message, 44, 662);
  ctx.fillStyle = "#b9d6e8";
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(match.detail, 44, 690);
  if (match.lastShot) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd166";
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(match.lastShot, 1236, 662);
    ctx.fillStyle = "#8fb4cc";
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText("M mute · R restart", 1236, 690);
  }
}

function drawTitle(ctx, match) {
  panel(ctx, 70, 150, 470, 330, 0.9);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText("Button &", 100, 216);
  ctx.fillText("Broom", 100, 264);
  ctx.fillStyle = "#eaf4fb";
  ctx.font = `600 19px ${FONT}`;
  const lines = [
    "Four ends against the Granite AI.",
    "Draws, guards and take-outs —",
    "the hammer decides the last word.",
    "",
    "Aim, set weight, pick your curl,",
    "click to release — then hold the",
    "mouse and sweep it home.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 100, 290 + i * 23));
  const pulse = 0.75 + Math.sin(match.time * 3.2) * 0.25;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = `800 23px ${FONT}`;
  ctx.fillText("▶  CLICK OR PRESS ENTER TO PLAY", 100, 458);
}

function drawEndScore(ctx, match) {
  const b = match.banner;
  if (!b) return;
  panel(ctx, 390, 210, 500, 250, 0.94);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 38px ${FONT}`;
  ctx.fillText(b.title, 640, 282);
  ctx.fillStyle = "#eaf4fb";
  ctx.font = `600 21px ${FONT}`;
  b.lines.forEach((line, i) => ctx.fillText(line, 640, 330 + i * 32));
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText(b.footer, 640, 428);
}

function drawMatchOver(ctx, match) {
  panel(ctx, 340, 170, 600, 330, 0.95);
  ctx.textAlign = "center";
  const won = match.scores[0] > match.scores[1];
  const tied = match.scores[0] === match.scores[1];
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(tied ? "Honours even" : won ? "You take the match!" : "Granite takes it", 640, 244);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText(`${match.scores[0]} — ${match.scores[1]}`, 640, 312);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = "#b9d6e8";
  ctx.fillText("End by end", 640, 352);
  match.endScores.forEach((pair, i) => {
    const x = 640 + (i - (match.endScores.length - 1) / 2) * 110;
    ctx.fillStyle = "#8fb4cc";
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`END ${i + 1}`, x, 386);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`${pair[0]}–${pair[1]}`, x, 418);
  });
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText("Press Enter or click for a rematch", 640, 468);
}

export function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(10,28,44,${alpha})`;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(150,200,235,.4)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}
