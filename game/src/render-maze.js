// Drawing the labyrinth itself: charted stone dim, lantern-lit stone warm,
// honest darkness beyond, and every actor readable at a glance when shrunk.

import { TILE_WALL, tileIndex } from "./maze-generator.js";
import { tileLightLevel, lanternRadiusTiles } from "./lantern-fog.js";

export const LAYOUT = {
  width: 1280, height: 800,
  board: { x: 22, y: 88, w: 908, h: 690 },
  sidebar: { x: 946, y: 88, w: 312, h: 690 },
  topBar: { x: 0, y: 0, w: 1280, h: 76 },
};

export function boardGeometry(run) {
  const { board } = LAYOUT;
  const tile = Math.min(board.w / run.maze.cols, board.h / run.maze.rows);
  const w = tile * run.maze.cols, h = tile * run.maze.rows;
  return { tile, x: board.x + (board.w - w) / 2, y: board.y + (board.h - h) / 2, w, h };
}

export function screenToTile(run, sx, sy) {
  const g = boardGeometry(run);
  const x = Math.floor((sx - g.x) / g.tile);
  const y = Math.floor((sy - g.y) / g.tile);
  return { x, y };
}

function stoneSpeckle(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 100) / 100;
}

function drawTile(ctx, run, geo, x, y, light) {
  const palette = run.level.palette;
  const px = geo.x + x * geo.tile, py = geo.y + y * geo.tile;
  const t = geo.tile;
  const isWall = run.maze.tiles[tileIndex(run.maze, x, y)] === TILE_WALL;
  if (light === 0) {
    ctx.fillStyle = palette.deep;
    ctx.fillRect(px, py, t + 0.5, t + 0.5);
    return;
  }
  if (isWall) {
    ctx.fillStyle = light === 2 ? palette.litWall : palette.wall;
    ctx.fillRect(px, py, t + 0.5, t + 0.5);
    // Bevelled cap so walls read instantly against corridors.
    ctx.fillStyle = light === 2 ? "rgba(255,240,200,0.35)" : "rgba(255,255,255,0.10)";
    ctx.fillRect(px, py, t, Math.max(2, t * 0.18));
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(px, py + t - Math.max(2, t * 0.16), t, Math.max(2, t * 0.16));
    if (stoneSpeckle(x, y) > 0.72) {
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(px + t * 0.2, py + t * 0.45, t * 0.5, 2);
    }
  } else {
    ctx.fillStyle = light === 2 ? palette.litFloor : palette.floor;
    ctx.fillRect(px, py, t + 0.5, t + 0.5);
    if (light === 2) { // warm lantern wash so lit corridors read against stone walls
      ctx.fillStyle = "rgba(255,186,92,0.20)";
      ctx.fillRect(px, py, t + 0.5, t + 0.5);
    }
    ctx.strokeStyle = light === 2 ? "rgba(60,40,10,0.25)" : "rgba(0,0,0,0.25)";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
    if (stoneSpeckle(x + 40, y) > 0.8) {
      ctx.fillStyle = light === 2 ? "rgba(80,55,15,0.35)" : "rgba(255,255,255,0.07)";
      ctx.beginPath();
      ctx.arc(px + t * 0.5, py + t * 0.55, Math.max(1.5, t * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawExitGate(ctx, run, geo, now) {
  const palette = run.level.palette;
  const t = geo.tile;
  const px = geo.x + run.exit.x * t, py = geo.y + run.exit.y * t;
  const unlocked = run.keysHeld >= run.keysNeeded;
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  // The gate's green beacon is visible through the dark: the way out is marked.
  const glow = ctx.createRadialGradient(px + t / 2, py + t / 2, 2, px + t / 2, py + t / 2, t * 2.4);
  glow.addColorStop(0, unlocked ? "rgba(90,255,150,0.55)" : "rgba(90,255,150,0.30)");
  glow.addColorStop(1, "rgba(90,255,150,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - t * 2, py - t * 2, t * 5, t * 5);
  ctx.fillStyle = unlocked ? "#123d24" : "#1c2b22";
  ctx.fillRect(px + t * 0.08, py + t * 0.05, t * 0.84, t * 0.95);
  ctx.strokeStyle = palette.exit;
  ctx.lineWidth = Math.max(2.5, t * 0.1);
  ctx.strokeRect(px + t * 0.12, py + t * 0.08, t * 0.76, t * 0.88);
  ctx.beginPath();
  ctx.arc(px + t / 2, py + t * 0.34, t * 0.2 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = unlocked ? "#c9ffd9" : palette.exit;
  ctx.fill();
  if (!unlocked) { // padlock bars until every key is held
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = Math.max(2, t * 0.09);
    for (const fx of [0.3, 0.5, 0.7]) {
      ctx.beginPath();
      ctx.moveTo(px + t * fx, py + t * 0.55);
      ctx.lineTo(px + t * fx, py + t * 0.95);
      ctx.stroke();
    }
  }
  ctx.font = `900 ${Math.max(13, t * 0.52)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  const labelY = py - t * 0.28 < geo.y + 14 ? py + t * 1.62 : py - t * 0.28;
  ctx.strokeText("EXIT", px + t / 2, labelY);
  ctx.fillStyle = palette.exit;
  ctx.fillText("EXIT", px + t / 2, labelY);
}

function drawKey(ctx, geo, key, now) {
  const t = geo.tile;
  const cx = geo.x + (key.x + 0.5) * t;
  const cy = geo.y + (key.y + 0.5) * t + Math.sin(now * 2.6 + key.x) * t * 0.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = Math.max(2.5, t * 0.13);
  ctx.beginPath();
  ctx.arc(-t * 0.16, 0, t * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(t * 0.34, 0);
  ctx.moveTo(t * 0.24, 0);
  ctx.lineTo(t * 0.24, t * 0.18);
  ctx.moveTo(t * 0.34, 0);
  ctx.lineTo(t * 0.34, t * 0.24);
  ctx.stroke();
  ctx.restore();
}

function drawFlask(ctx, geo, flask) {
  const t = geo.tile;
  const cx = geo.x + (flask.x + 0.5) * t, cy = geo.y + (flask.y + 0.55) * t;
  ctx.fillStyle = "#ff9f43";
  ctx.beginPath();
  ctx.arc(cx, cy, t * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe3b3";
  ctx.fillRect(cx - t * 0.08, cy - t * 0.42, t * 0.16, t * 0.2);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.arc(cx - t * 0.09, cy - t * 0.08, t * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrap(ctx, geo, trap) {
  const t = geo.tile;
  const px = geo.x + trap.x * t, py = geo.y + trap.y * t;
  ctx.fillStyle = trap.sprung ? "#5c2e2e" : "#3a3f4a";
  ctx.fillRect(px + t * 0.14, py + t * 0.62, t * 0.72, t * 0.22);
  ctx.fillStyle = trap.sprung ? "#c9c9c9" : "#9aa3b2";
  for (let i = 0; i < 4; i++) {
    const sx = px + t * (0.2 + i * 0.18);
    ctx.beginPath();
    ctx.moveTo(sx, py + t * 0.66);
    ctx.lineTo(sx + t * 0.07, py + t * (trap.sprung ? 0.22 : 0.42));
    ctx.lineTo(sx + t * 0.14, py + t * 0.66);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWarden(ctx, geo, warden, now) {
  const t = geo.tile * 1.22; // actors stand taller than one tile so they read when shrunk
  const cx = geo.x + (warden.px + 0.5) * geo.tile;
  const cy = geo.y + (warden.py + 0.5) * geo.tile + Math.sin(now * 4 + warden.home.x) * t * 0.04;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + t * 0.36, t * 0.32, t * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hooded cloak, wider at the hem, with a torn edge.
  ctx.fillStyle = warden.state === "chase" ? "#6e1423" : "#3d2438";
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.44);
  ctx.quadraticCurveTo(cx + t * 0.34, cy - t * 0.1, cx + t * 0.36, cy + t * 0.4);
  ctx.lineTo(cx + t * 0.16, cy + t * 0.3);
  ctx.lineTo(cx, cy + t * 0.42);
  ctx.lineTo(cx - t * 0.16, cy + t * 0.3);
  ctx.lineTo(cx - t * 0.36, cy + t * 0.4);
  ctx.quadraticCurveTo(cx - t * 0.34, cy - t * 0.1, cx, cy - t * 0.44);
  ctx.fill();
  ctx.fillStyle = "#12060d";
  ctx.beginPath();
  ctx.arc(cx, cy - t * 0.2, t * 0.19, 0, Math.PI * 2);
  ctx.fill();
  const eyeGlow = warden.state === "chase" ? "#ff4757" : "#ff8fa3";
  ctx.fillStyle = eyeGlow;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * t * 0.08 * warden.facing + (warden.facing > 0 ? t * 0.03 : -t * 0.03),
            cy - t * 0.2, Math.max(1.8, t * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  if (warden.state === "chase") {
    ctx.font = `900 ${Math.max(15, t * 0.6)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText("!", cx, cy - t * 0.62);
    ctx.fillStyle = "#ff4757";
    ctx.fillText("!", cx, cy - t * 0.62);
  }
}

function drawPlayer(ctx, run, geo, now) {
  const t = geo.tile * 1.22;
  const player = run.player;
  const cx = geo.x + (player.px + 0.5) * geo.tile;
  const cy = geo.y + (player.py + 0.5) * geo.tile;
  const bob = player.moving ? Math.abs(Math.sin(now * 11)) * t * 0.07 : Math.sin(now * 2.2) * t * 0.02;
  // Lantern light pool under everything the bearer stands near.
  const radiusPx = lanternRadiusTiles(run.oil, run.oilMax) * t;
  const pool = ctx.createRadialGradient(cx, cy, t * 0.3, cx, cy, radiusPx);
  pool.addColorStop(0, "rgba(255,196,90,0.34)");
  pool.addColorStop(0.65, "rgba(255,170,60,0.13)");
  pool.addColorStop(1, "rgba(255,170,60,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(cx - radiusPx, cy - radiusPx, radiusPx * 2, radiusPx * 2);

  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + t * 0.38, t * 0.3, t * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Teal cloak and hood.
  ctx.fillStyle = run.hurtTimer > 0 && Math.floor(now * 14) % 2 === 0 ? "#e8f6ff" : "#14666b";
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.46 - bob);
  ctx.quadraticCurveTo(cx + t * 0.32, cy - t * 0.05 - bob, cx + t * 0.3, cy + t * 0.4);
  ctx.lineTo(cx - t * 0.3, cy + t * 0.4);
  ctx.quadraticCurveTo(cx - t * 0.32, cy - t * 0.05 - bob, cx, cy - t * 0.46 - bob);
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(cx + player.facing * t * 0.05, cy - t * 0.24 - bob, t * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0d3f45";
  ctx.beginPath();
  ctx.arc(cx + player.facing * t * 0.05, cy - t * 0.3 - bob, t * 0.17, Math.PI, Math.PI * 2);
  ctx.fill();
  // The lantern itself, swung out front, flame flickering.
  const lx = cx + player.facing * t * 0.42;
  const ly = cy + t * 0.05 - bob + Math.sin(now * 6) * t * 0.03;
  const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, t * 0.55);
  flame.addColorStop(0, "rgba(255,230,160,0.95)");
  flame.addColorStop(0.4, "rgba(255,180,70,0.55)");
  flame.addColorStop(1, "rgba(255,160,50,0)");
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(lx, ly, t * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2b2118";
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.strokeRect(lx - t * 0.13, ly - t * 0.17, t * 0.26, t * 0.34);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(lx - t * 0.08, ly - t * 0.11, t * 0.16, t * 0.22);
}

function drawCompassArrow(ctx, run, geo) {
  if (!run.pulseTarget || run.pulseTimer <= 0) return;
  const t = geo.tile;
  const cx = geo.x + (run.player.px + 0.5) * t;
  const cy = geo.y + (run.player.py + 0.5) * t;
  const angle = Math.atan2(run.pulseTarget.y - run.player.y, run.pulseTarget.x - run.player.x);
  const ax = cx + Math.cos(angle) * t * 1.5;
  const ay = cy + Math.sin(angle) * t * 1.5;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = "#8affff";
  ctx.beginPath();
  ctx.moveTo(t * 0.42, 0);
  ctx.lineTo(-t * 0.25, -t * 0.26);
  ctx.lineTo(-t * 0.1, 0);
  ctx.lineTo(-t * 0.25, t * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = `800 ${Math.max(12, t * 0.42)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  const label = run.pulseTarget.label || "";
  ctx.strokeText(label, ax, ay - t * 0.55);
  ctx.fillStyle = "#8affff";
  ctx.fillText(label, ax, ay - t * 0.55);
}

export function drawMazeBoard(ctx, run, now) {
  const geo = boardGeometry(run);
  const { board } = LAYOUT;
  ctx.fillStyle = "#0a0f14";
  ctx.fillRect(board.x - 6, board.y - 6, board.w + 12, board.h + 12);
  ctx.strokeStyle = "rgba(255,209,102,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(board.x - 6, board.y - 6, board.w + 12, board.h + 12);
  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.x, geo.y, geo.w, geo.h);
  ctx.clip();
  ctx.fillStyle = run.level.palette.deep;
  ctx.fillRect(geo.x, geo.y, geo.w, geo.h);
  for (let y = 0; y < run.maze.rows; y++) {
    for (let x = 0; x < run.maze.cols; x++) {
      drawTile(ctx, run, geo, x, y, tileLightLevel(run, x, y, run.player.px, run.player.py));
    }
  }
  // Chalk marks the bearer left to remember a junction.
  ctx.strokeStyle = "rgba(240,248,255,0.9)";
  ctx.lineWidth = Math.max(2, geo.tile * 0.09);
  for (const mark of run.chalkMarks) {
    const [mx, my] = mark.split(",").map(Number);
    const px = geo.x + mx * geo.tile, py = geo.y + my * geo.tile, t = geo.tile;
    ctx.beginPath();
    ctx.moveTo(px + t * 0.28, py + t * 0.28);
    ctx.lineTo(px + t * 0.72, py + t * 0.72);
    ctx.moveTo(px + t * 0.72, py + t * 0.28);
    ctx.lineTo(px + t * 0.28, py + t * 0.72);
    ctx.stroke();
  }
  // Queued click-route dots.
  ctx.fillStyle = "rgba(138,255,255,0.8)";
  for (const step of run.clickPath) {
    ctx.beginPath();
    ctx.arc(geo.x + (step.x + 0.5) * geo.tile, geo.y + (step.y + 0.5) * geo.tile,
            Math.max(2, geo.tile * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  const seen = (tile) => tileLightLevel(run, tile.x, tile.y, run.player.px, run.player.py) > 0;
  for (const trap of run.traps) if (seen(trap)) drawTrap(ctx, geo, trap);
  for (const flask of run.flasks) if (!flask.taken && seen(flask)) drawFlask(ctx, geo, flask);
  for (const pile of run.chalkPiles) {
    if (pile.taken || !seen(pile)) continue;
    ctx.fillStyle = "#eef6ff";
    ctx.fillRect(geo.x + (pile.x + 0.32) * geo.tile, geo.y + (pile.y + 0.44) * geo.tile,
                 geo.tile * 0.36, geo.tile * 0.13);
  }
  for (const key of run.keys) if (!key.taken && seen(key)) drawKey(ctx, geo, key, now);
  drawExitGate(ctx, run, geo, now);
  for (const warden of run.wardens) if (seen(warden)) drawWarden(ctx, geo, warden, now);
  drawPlayer(ctx, run, geo, now);
  drawCompassArrow(ctx, run, geo);
  if (run.pulseTimer > 0) {
    const t = geo.tile;
    const cx = geo.x + (run.player.px + 0.5) * t;
    const cy = geo.y + (run.player.py + 0.5) * t;
    ctx.strokeStyle = `rgba(138,255,255,${0.5 * run.pulseTimer})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, t * (6 - run.pulseTimer * 2), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  return geo;
}
