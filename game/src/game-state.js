// One run's whole state, plus the persistent progress (unlocked labyrinths,
// medals, best scores) kept in localStorage between visits.

import { LABYRINTHS, endlessLabyrinth, medalsEarnedOnRun } from "./levels-and-medals.js";
import { generateMaze, placeRunFurniture } from "./maze-generator.js";
import { makeSeededRandom, dailySeedFor, hashSeedText } from "./seeded-random.js";
import { revealAroundLantern, exploredPercent } from "./lantern-fog.js";

const PROGRESS_KEY = "lanternfall-progress-v1";

export function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { unlocked: 1, medals: {}, bestScore: {}, finished: {}, ...parsed };
    }
  } catch { /* private mode: play without saving */ }
  return { unlocked: 1, medals: {}, bestScore: {}, finished: {} };
}

export function saveProgress(progress) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch { /* ignore */ }
}

export function createGame() {
  return {
    screen: "menu",           // menu | playing | paused | atlas | complete | gameover | victory
    mode: "expedition",
    menuIndex: 0,
    levelIndex: 0,
    depth: 0,
    run: null,
    progress: loadProgress(),
    message: "",
    messageTimer: 0,
    buttons: [],
    shotMode: null,
    totalScore: 0,
    lastResult: null,
    failReason: "",
    keysHeld: new Set(),
  };
}

export function levelForRun(game) {
  if (game.mode === "endless") return endlessLabyrinth(game.depth);
  return LABYRINTHS[Math.min(game.levelIndex, LABYRINTHS.length - 1)];
}

export function seedForRun(game) {
  if (game.mode === "daily") return dailySeedFor();
  if (game.mode === "endless") return hashSeedText(`descent-${game.depth}-${game.runSeedBase}`);
  return hashSeedText(`labyrinth-${game.levelIndex}-${game.mode}`);
}

export function startRun(game, { keepTotal = false } = {}) {
  const level = levelForRun(game);
  if (game.runSeedBase === undefined) game.runSeedBase = Math.floor(Math.random() * 1e9);
  const rng = makeSeededRandom(seedForRun(game));
  const maze = generateMaze(level.cols, level.rows, level.braid, rng);
  const furniture = placeRunFurniture(maze, level, rng);
  const run = {
    level, maze,
    start: furniture.start, exit: furniture.exit,
    keys: furniture.keys, flasks: furniture.flasks, traps: furniture.traps,
    chalkPiles: furniture.chalkPiles,
    wardens: furniture.wardenSpawns.map((spawn, i) => ({
      x: spawn.x, y: spawn.y, px: spawn.x, py: spawn.y,
      home: { ...spawn }, path: [], stepTimer: 0.3 + i * 0.17,
      state: "patrol", alert: 0, facing: 1,
    })),
    player: { x: furniture.start.x, y: furniture.start.y, px: furniture.start.x, py: furniture.start.y, facing: 1, moving: false },
    charted: new Uint8Array(maze.cols * maze.rows),
    chalkMarks: new Set(),
    chalk: 6, hearts: 3,
    oil: level.oil, oilMax: level.oil,
    time: 0, steps: 0, score: 0,
    keysHeld: 0, keysNeeded: level.keys,
    pulseTimer: 0, pulseCooldown: 0, pulseTarget: null,
    hurtTimer: 0, slowTimer: 0, lowOilWarned: false,
    clickPath: [], finished: false, caughtCount: 0,
    countdown: game.mode === "timetrial" ? level.par + 45 : null,
    exploredPct: 0,
  };
  game.run = run;
  if (!keepTotal) game.totalScore = 0;
  revealAroundLantern(run, run.player.x, run.player.y);
  run.exploredPct = exploredPercent(run);
  game.screen = "playing";
  setMessage(game, `${level.name} — find ${level.keys} key${level.keys > 1 ? "s" : ""}, then the EXIT gate.`);
  return run;
}

export function setMessage(game, text, seconds = 4) {
  game.message = text;
  game.messageTimer = seconds;
}

// Score: keys and charting pay, time and steps tax, leftover oil is a bonus.
// A wrong turn therefore costs twice — oil burned and points shed.
export function computeRunScore(run) {
  const keyPoints = run.keysHeld * 400;
  const chartPoints = run.exploredPct * 6;
  const oilBonus = Math.round(run.oil) * 3;
  const timeTax = Math.floor(run.time) * 4;
  const stepTax = run.steps * 2;
  return Math.max(0, 1000 + keyPoints + chartPoints + oilBonus - timeTax - stepTax);
}

export function finishRun(game) {
  const run = game.run;
  run.finished = true;
  run.exploredPct = exploredPercent(run);
  run.score = computeRunScore(run) + (run.finished ? 750 : 0);
  game.totalScore += run.score;
  const earned = game.mode === "expedition" || game.mode === "daily"
    ? medalsEarnedOnRun({ finished: true, time: run.time, exploredPct: run.exploredPct }, game.levelIndex)
    : [];
  game.lastResult = {
    levelName: run.level.name, time: run.time, steps: run.steps,
    score: run.score, exploredPct: run.exploredPct, oilLeft: Math.round(run.oil),
    medals: earned, keysHeld: run.keysHeld, keysNeeded: run.keysNeeded,
  };
  if (game.mode === "expedition") {
    const progress = game.progress;
    progress.finished[game.levelIndex] = true;
    progress.unlocked = Math.max(progress.unlocked, Math.min(LABYRINTHS.length, game.levelIndex + 2));
    const owned = new Set(progress.medals[game.levelIndex] || []);
    earned.forEach((m) => owned.add(m));
    progress.medals[game.levelIndex] = [...owned];
    progress.bestScore[game.levelIndex] = Math.max(progress.bestScore[game.levelIndex] || 0, run.score);
    saveProgress(progress);
  }
  game.screen = (game.mode === "expedition" && game.levelIndex >= LABYRINTHS.length - 1)
    ? "victory" : "complete";
}

export function failRun(game, reason) {
  game.failReason = reason;
  game.lastResult = {
    levelName: game.run.level.name, time: game.run.time, steps: game.run.steps,
    score: computeRunScore(game.run), exploredPct: exploredPercent(game.run),
    oilLeft: Math.round(game.run.oil), medals: [],
    keysHeld: game.run.keysHeld, keysNeeded: game.run.keysNeeded,
  };
  game.screen = "gameover";
}
