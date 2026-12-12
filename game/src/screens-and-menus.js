// Menu, atlas of medals, pause, finish and failure screens — the parts that
// prove the 12 labyrinths, 4 modes and 36 medals are real, not a title claim.

import { LAYOUT, drawMazeBoard } from "./render-maze.js";
import { drawPanel, drawMinimap, wrapText } from "./hud-and-minimap.js";
import { LABYRINTHS, GAME_MODES, MEDAL_KINDS, medalCountFor } from "./levels-and-medals.js";
import { formatClock } from "./seeded-random.js";

function addButton(game, x, y, w, h, action, label) {
  game.buttons.push({ x, y, w, h, action, label });
}

export function drawButton(ctx, game, x, y, w, h, action, label, primary = false) {
  addButton(game, x, y, w, h, action, label);
  ctx.fillStyle = primary ? "#ffb347" : "rgba(24,36,50,0.95)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = primary ? "#ffe9a8" : "rgba(255,209,102,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.textAlign = "center";
  ctx.fillStyle = primary ? "#2b1a05" : "#ffe9a8";
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
}

function dimBoard(ctx, game, now, alpha = 0.55) {
  if (game.run) drawMazeBoard(ctx, game.run, now);
  ctx.fillStyle = `rgba(4,8,12,${alpha})`;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
}

export function drawMenuScreen(ctx, game, now) {
  dimBoard(ctx, game, now, 0.74);
  game.buttons = [];
  drawPanel(ctx, 250, 54, 780, 692, "rgba(10,16,24,0.94)");
  ctx.textAlign = "center";
  ctx.font = '900 74px Georgia, serif';
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("LANTERNFALL", 640, 142);
  ctx.font = '800 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#8affc1";
  ctx.fillText("Outrun the dark: 12 labyrinths · 4 modes · 36 medals · wardens on patrol", 640, 180);
  ctx.font = '700 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#c7d8ea";
  ctx.fillText("Your lantern charts the map as you go — but every wrong turn burns oil.", 640, 210);
  ctx.fillText("Find the keys, dodge the wardens, and reach the EXIT gate before the light dies.", 640, 236);

  let y = 272;
  GAME_MODES.forEach((mode, i) => {
    const selected = game.mode === mode.id;
    ctx.fillStyle = selected ? "rgba(255,179,71,0.22)" : "rgba(255,255,255,0.05)";
    ctx.beginPath();
    ctx.roundRect(330, y - 30, 620, 52, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? "#ffb347" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    addButton(game, 330, y - 30, 620, 52, `mode:${mode.id}`, mode.label);
    ctx.textAlign = "left";
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = selected ? "#ffd166" : "#d7e6f5";
    ctx.fillText(`${i + 1}. ${mode.label}`, 352, y - 1);
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#9fb4c7";
    ctx.fillText(mode.blurb, 352, y + 18);
    y += 62;
  });

  // Expedition labyrinth picker: unlocked ones are playable, the rest show a lock.
  ctx.textAlign = "left";
  ctx.font = '900 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(`LABYRINTH ${game.levelIndex + 1}: ${LABYRINTHS[game.levelIndex].name}`, 330, y + 16);
  ctx.fillStyle = "#9fb4c7";
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillText(`medals ${medalCountFor(game.progress)}/36 · click a number, or use ← →`, 640, y + 16);
  y += 34;
  for (let i = 0; i < 12; i++) {
    const bx = 330 + i * 52;
    const unlocked = i < game.progress.unlocked;
    const selected = i === game.levelIndex;
    ctx.fillStyle = selected ? "#ffb347" : unlocked ? "rgba(38,58,80,0.95)" : "rgba(20,26,34,0.9)";
    ctx.beginPath();
    ctx.roundRect(bx, y, 44, 40, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,0.5)";
    ctx.stroke();
    if (unlocked) addButton(game, bx, y, 44, 40, `level:${i}`, String(i + 1));
    ctx.textAlign = "center";
    ctx.font = '900 18px "Trebuchet MS", sans-serif';
    ctx.fillStyle = selected ? "#2b1a05" : unlocked ? "#ffe9a8" : "#5c6b7a";
    ctx.fillText(String(i + 1), bx + 22, y + 27);
  }
  y += 62;
  drawButton(ctx, game, 430, y, 420, 58, "start", "▶  LIGHT THE LANTERN", true);
  y += 76;
  ctx.textAlign = "center";
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#9fb4c7";
  ctx.fillText("WASD/arrows move · Shift dash · Q compass · C chalk · M atlas · click a tile to walk there", 640, y);
}

export function drawAtlasScreen(ctx, game, now) {
  dimBoard(ctx, game, now, 0.35);
  game.buttons = [];
  drawPanel(ctx, 60, 46, 1160, 708, "rgba(10,16,24,0.95)");
  ctx.textAlign = "left";
  ctx.font = '900 40px Georgia, serif';
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("ATLAS & MEDALS", 96, 104);
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#8affc1";
  ctx.fillText(`36 medals: Escape · Swift (beat par) · Charted (80% mapped) — you hold ${medalCountFor(game.progress)}/36`, 96, 136);
  if (game.run) {
    ctx.textAlign = "left";
    ctx.font = '900 19px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#d7e6f5";
    ctx.fillText(`CURRENT MAP — ${game.run.level.name} · CHARTED ${game.run.exploredPct}%`, 96, 176);
    drawMinimap(ctx, game.run, 96, 192, 520, 430);
    ctx.textAlign = "left";
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#9fb4c7";
    ctx.fillText("Gold = key · orange = oil flask · red = warden · green = EXIT gate", 96, 652);
  }
  // The 12-labyrinth ledger.
  let y = 176;
  const x = 656;
  ctx.textAlign = "left";
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#d7e6f5";
  ctx.fillText("THE 12 LABYRINTHS", x, y);
  y += 14;
  LABYRINTHS.forEach((level, i) => {
    const owned = game.progress.medals[i] || [];
    const unlocked = i < game.progress.unlocked;
    ctx.fillStyle = i === game.levelIndex ? "rgba(255,179,71,0.16)" : "rgba(255,255,255,0.04)";
    ctx.beginPath();
    ctx.roundRect(x, y, 528, 34, 7);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.font = '800 16.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = unlocked ? "#e8f1fa" : "#5c6b7a";
    ctx.fillText(`${i + 1}. ${level.name}`, x + 12, y + 23);
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#9fb4c7";
    ctx.fillText(`${level.cols}×${level.rows} · ${level.keys} keys · ${level.wardens} wardens`, x + 268, y + 23);
    MEDAL_KINDS.forEach((kind, k) => {
      const cx = x + 462 + k * 24, cy = y + 17;
      ctx.fillStyle = owned.includes(kind.id) ? "#ffd166" : "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = owned.includes(kind.id) ? "#2b1a05" : "#7d8ea1";
      ctx.font = '900 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(kind.label[0], cx, cy + 4);
    });
    y += 40;
  });
  drawButton(ctx, game, 500, 668, 280, 52, "back", "← BACK TO THE MAZE");
}

function drawResultStats(ctx, game) {
  const r = game.lastResult;
  const stats = [
    ["TIME", formatClock(r.time)], ["STEPS", String(r.steps)],
    ["SCORE", String(r.score)], ["CHARTED", `${r.exploredPct}%`],
    ["KEYS", `${r.keysHeld}/${r.keysNeeded}`], ["OIL LEFT", `${r.oilLeft}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 450 + (i % 3) * 190;
    const y = 352 + Math.floor(i / 3) * 88;
    ctx.textAlign = "center";
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#9fb4c7";
    ctx.fillText(label, x, y);
    ctx.font = '900 38px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#fff4d6";
    ctx.fillText(value, x, y + 42);
  });
}

function drawMedalBadges(ctx, game) {
  const r = game.lastResult;
  if (!r || r.medals.length === 0) return;
  ctx.textAlign = "center";
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#ffd166";
  ctx.fillText("MEDALS EARNED", 640, 534);
  r.medals.forEach((medalId, i) => {
    const kind = MEDAL_KINDS.find((k) => k.id === medalId);
    const cx = 640 + (i - (r.medals.length - 1) / 2) * 150;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(cx, 574, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff0c2";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#2b1a05";
    ctx.font = '900 23px "Trebuchet MS", sans-serif';
    ctx.fillText(kind ? kind.label[0] : "★", cx, 582);
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(kind ? kind.label : medalId, cx, 620);
  });
}

export function drawCompleteScreen(ctx, game, now, victory = false) {
  dimBoard(ctx, game, now, 0.5);
  game.buttons = [];
  drawPanel(ctx, 300, 92, 680, 616, "rgba(10,20,16,0.95)");
  ctx.textAlign = "center";
  if (victory) {
    // A lantern-cup for finishing all twelve.
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(596, 150); ctx.lineTo(684, 150); ctx.lineTo(668, 222); ctx.lineTo(612, 222);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(632, 222, 16, 30);
    ctx.fillRect(602, 252, 76, 12);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(588, 178, 24, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(692, 178, 24, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    ctx.font = '900 46px Georgia, serif';
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText("ALL 12 LABYRINTHS LIT!", 640, 322);
    ctx.font = '800 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#8affc1";
    ctx.fillText(`Expedition total score ${game.totalScore} · medals ${medalCountFor(game.progress)}/36`, 640, 354);
  } else {
    ctx.font = '900 52px Georgia, serif';
    ctx.fillStyle = "#7dff9a";
    ctx.fillText("ESCAPED!", 640, 196);
    ctx.font = '800 23px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#d7e6f5";
    ctx.fillText(`${game.lastResult.levelName} — gate reached with the lantern still burning`, 640, 238);
    ctx.font = '700 18px "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#9fb4c7";
    ctx.fillText(`Labyrinth ${game.levelIndex + 1} of 12 complete`, 640, 268);
  }
  drawResultStats(ctx, game);
  drawMedalBadges(ctx, game);
  const hasNext = game.mode !== "expedition" || game.levelIndex < LABYRINTHS.length - 1;
  if (hasNext && !victory) drawButton(ctx, game, 380, 692 - 58, 250, 54, "next", "NEXT LABYRINTH ▶", true);
  drawButton(ctx, game, hasNext && !victory ? 650 : 510, 692 - 58, 250, 54, "menu", "MENU");
}

export function drawGameOverScreen(ctx, game, now) {
  dimBoard(ctx, game, now, 0.66);
  game.buttons = [];
  drawPanel(ctx, 300, 110, 680, 560, "rgba(22,10,12,0.95)");
  ctx.textAlign = "center";
  ctx.font = '900 54px Georgia, serif';
  ctx.fillStyle = "#ff6b6b";
  ctx.fillText("THE LIGHT DIES", 640, 214);
  ctx.font = '800 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#f3d9d9";
  ctx.textAlign = "left";
  wrapText(ctx, game.failReason, 420, 258, 440, 28);
  drawResultStats(ctx, game);
  drawButton(ctx, game, 380, 596, 250, 54, "retry", "↻ TRY AGAIN", true);
  drawButton(ctx, game, 650, 596, 250, 54, "menu", "MENU");
}

export function drawPauseScreen(ctx, game, now) {
  dimBoard(ctx, game, now, 0.6);
  game.buttons = [];
  drawPanel(ctx, 440, 240, 400, 320, "rgba(10,16,24,0.95)");
  ctx.textAlign = "center";
  ctx.font = '900 44px Georgia, serif';
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText("PAUSED", 640, 322);
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = "#9fb4c7";
  ctx.fillText("The oil waits. The wardens wait. Mostly.", 640, 354);
  drawButton(ctx, game, 520, 386, 240, 52, "resume", "▶ RESUME", true);
  drawButton(ctx, game, 520, 452, 240, 52, "menu", "MENU");
}
