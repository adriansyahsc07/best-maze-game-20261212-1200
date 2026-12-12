// The counted run, in type big enough to read on a shrunken contact sheet:
// TIME, STEPS, SCORE, KEYS, OIL, hearts, and a minimap that fills as you go.

import { LAYOUT } from "./render-maze.js";
import { TILE_WALL, tileIndex } from "./maze-generator.js";
import { formatClock, clamp } from "./seeded-random.js";

export function drawPanel(ctx, x, y, w, h, fill = "rgba(13,20,28,0.92)") {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.4)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function hudStat(ctx, label, value, x, y, valueColour = "#fff4d6") {
  ctx.textAlign = "left";
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#9fb4c7";
  ctx.fillText(label, x, y);
  ctx.font = '900 30px "Trebuchet MS", sans-serif';
  ctx.fillStyle = valueColour;
  ctx.fillText(value, x, y + 32);
}

export function drawTopBar(ctx, game) {
  const run = game.run;
  ctx.fillStyle = "#0a1017";
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.topBar.h);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(0, LAYOUT.topBar.h - 3, LAYOUT.width, 3);
  ctx.textAlign = "left";
  ctx.font = '900 34px Georgia, serif';
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("LANTERNFALL", 22, 42);
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#9fb4c7";
  if (run) {
    const modeLabel = game.mode === "expedition"
      ? `Labyrinth ${game.levelIndex + 1} of 12 — ${run.level.name}`
      : `${game.mode.toUpperCase()} — ${run.level.name}`;
    ctx.fillText(modeLabel, 24, 66);
  }
  if (!run) return;
  hudStat(ctx, "TIME", formatClock(run.time), 470, 26);
  hudStat(ctx, "STEPS", String(run.steps), 590, 26);
  hudStat(ctx, "SCORE", String(run.score), 720, 26, "#8affc1");
  hudStat(ctx, "KEYS", `${run.keysHeld}/${run.keysNeeded}`, 880, 26, "#ffd166");
  if (run.countdown !== null) {
    hudStat(ctx, "LEFT", formatClock(run.countdown), 990, 26,
            run.countdown < 20 ? "#ff6b6b" : "#8affff");
  }
  // Hearts, top right.
  for (let i = 0; i < 3; i++) {
    const cx = 1130 + i * 44, cy = 34;
    ctx.fillStyle = i < run.hearts ? "#ff5d73" : "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(cx, cy + 14);
    ctx.bezierCurveTo(cx - 20, cy - 2, cx - 11, cy - 18, cx, cy - 7);
    ctx.bezierCurveTo(cx + 11, cy - 18, cx + 20, cy - 2, cx, cy + 14);
    ctx.fill();
  }
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#9fb4c7";
  ctx.fillText("HEARTS", 1122, 66);
}

// The minimap: charted corridors in stone blue, darkness where you have not
// been, you as a white dot, keys gold, the EXIT a green gate. It fills as you go.
export function drawMinimap(ctx, run, x, y, w, h) {
  ctx.fillStyle = "#05080d";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const tile = Math.min((w - 16) / run.maze.cols, (h - 16) / run.maze.rows);
  const ox = x + (w - tile * run.maze.cols) / 2;
  const oy = y + (h - tile * run.maze.rows) / 2;
  for (let ty = 0; ty < run.maze.rows; ty++) {
    for (let tx = 0; tx < run.maze.cols; tx++) {
      if (!run.charted[tileIndex(run.maze, tx, ty)]) continue;
      const wall = run.maze.tiles[tileIndex(run.maze, tx, ty)] === TILE_WALL;
      ctx.fillStyle = wall ? "#42506b" : "#a8bdd4";
      ctx.fillRect(ox + tx * tile, oy + ty * tile, tile + 0.5, tile + 0.5);
    }
  }
  const dot = (tx, ty, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * tile, oy + (ty + 0.5) * tile, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of run.keys) if (!key.taken) dot(key.x, key.y, "#ffd166", Math.max(3, tile * 0.45));
  for (const flask of run.flasks) if (!flask.taken) dot(flask.x, flask.y, "#ff9f43", Math.max(2.5, tile * 0.35));
  // EXIT marker with label, always findable on the map.
  const ex = ox + (run.exit.x + 0.5) * tile, ey = oy + (run.exit.y + 0.5) * tile;
  ctx.fillStyle = "#123d24";
  ctx.fillRect(ex - 9, ey - 9, 18, 18);
  ctx.strokeStyle = "#7dff9a";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(ex - 9, ey - 9, 18, 18);
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  const labelY = ey - 14 < y + 16 ? ey + 26 : ey - 14;
  ctx.strokeText("EXIT", ex, labelY);
  ctx.fillStyle = "#7dff9a";
  ctx.fillText("EXIT", ex, labelY);
  for (const warden of run.wardens) {
    if (run.charted[tileIndex(run.maze, warden.x, warden.y)]) dot(warden.x, warden.y, "#ff4757", Math.max(3, tile * 0.42));
  }
  dot(run.player.x, run.player.y, "#ffffff", Math.max(3.5, tile * 0.5));
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (run.player.x + 0.5) * tile, oy + (run.player.y + 0.5) * tile,
          Math.max(6, tile * 0.85), 0, Math.PI * 2);
  ctx.stroke();
}

export function drawSidebar(ctx, game) {
  const run = game.run;
  const { sidebar } = LAYOUT;
  drawPanel(ctx, sidebar.x, sidebar.y, sidebar.w, sidebar.h);
  const x = sidebar.x + 18;
  let y = sidebar.y + 34;
  ctx.textAlign = "left";
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("MAP — FILLS AS YOU GO", x, y);
  y += 12;
  drawMinimap(ctx, run, x, y, sidebar.w - 36, 212);
  y += 212 + 32;
  ctx.textAlign = "left";
  ctx.font = '900 20px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#d7e6f5";
  ctx.fillText(`CHARTED ${run.exploredPct}%`, x, y);
  ctx.fillStyle = "#9fb4c7";
  ctx.font = '700 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = "right";
  ctx.fillText(`par ${formatClock(run.level.par)}`, x + sidebar.w - 36, y);
  ctx.textAlign = "left";
  y += 18;
  // Charted progress bar.
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath(); ctx.roundRect(x, y, sidebar.w - 36, 14, 7); ctx.fill();
  ctx.fillStyle = "#7db8ff";
  ctx.beginPath(); ctx.roundRect(x, y, (sidebar.w - 36) * clamp(run.exploredPct / 100, 0, 1), 14, 7); ctx.fill();
  y += 44;
  // Oil gauge: the wrong-turn tax, impossible to miss.
  const oilFraction = clamp(run.oil / run.oilMax, 0, 1);
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = oilFraction < 0.25 ? "#ff6b6b" : "#ffb347";
  ctx.fillText(`LANTERN OIL ${Math.round(oilFraction * 100)}%`, x, y);
  y += 14;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath(); ctx.roundRect(x, y, sidebar.w - 36, 22, 9); ctx.fill();
  const oilGrad = ctx.createLinearGradient(x, 0, x + sidebar.w - 36, 0);
  oilGrad.addColorStop(0, oilFraction < 0.25 ? "#ff4757" : "#ff9f43");
  oilGrad.addColorStop(1, "#ffd166");
  ctx.fillStyle = oilGrad;
  ctx.beginPath(); ctx.roundRect(x, y, (sidebar.w - 36) * oilFraction, 22, 9); ctx.fill();
  y += 52;
  ctx.font = '800 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#d7e6f5";
  const gateText = run.keysHeld >= run.keysNeeded
    ? "EXIT GATE: OPEN — run for it!"
    : `EXIT GATE: locked (${run.keysNeeded - run.keysHeld} key${run.keysNeeded - run.keysHeld > 1 ? "s" : ""} to find)`;
  ctx.fillStyle = run.keysHeld >= run.keysNeeded ? "#7dff9a" : "#ffd166";
  ctx.fillText(gateText, x, y);
  y += 32;
  ctx.fillStyle = "#d7e6f5";
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillText(`Chalk marks left: ${run.chalk}   (C to mark)`, x, y);
  y += 26;
  ctx.fillText(run.pulseCooldown > 0
    ? `Compass pulse recharging… ${Math.ceil(run.pulseCooldown)}s`
    : "Compass pulse ready   (Q)", x, y);
  y += 38;
  ctx.fillStyle = "#9fb4c7";
  ctx.font = '700 15.5px "Trebuchet MS", sans-serif';
  const controls = [
    "WASD / arrows — move · Shift — dash",
    "Click a tile — walk the route there",
    "Q — compass pulse · C — chalk mark",
    "M — atlas · P — pause · R — restart",
  ];
  for (const line of controls) { ctx.fillText(line, x, y); y += 23; }
  if (game.message && game.messageTimer > 0) {
    y += 10;
    drawPanel(ctx, x - 6, y - 26, sidebar.w - 24, 78, "rgba(40,30,10,0.95)");
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffe9a8";
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    wrapText(ctx, game.message, x + 4, y, sidebar.w - 56, 20);
  }
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}
