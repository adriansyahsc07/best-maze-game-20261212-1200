// Deterministic screenshot staging (?shot=cover|late|map|finish): each shot is
// a real run of the game's own code, walked partway so the charted map, keys,
// wardens and counted HUD all show honestly in one frame.

import { startRun, finishRun, setMessage, computeRunScore } from "./game-state.js";
import { bfsPath, collectFloorTiles, bfsDistances, tileIndex } from "./maze-generator.js";
import { revealAroundLantern, exploredPercent } from "./lantern-fog.js";

function walkAndChart(run, target) {
  const path = bfsPath(run.maze, run.player.x, run.player.y, target.x, target.y);
  for (const step of path) revealAroundLantern(run, step.x, step.y);
  return path;
}

function chartExpedition(run, extraTargets, keyRoutes = 2, exitFraction = 0.55) {
  // Chart the routes a real player would have walked: to the keys already
  // collected, a couple of flasks, and partway toward the exit — leaving
  // honest darkness in the corners so the map visibly fills as you go.
  for (const key of run.keys.slice(0, keyRoutes)) walkAndChart(run, key);
  for (const flask of run.flasks.slice(0, 2)) walkAndChart(run, flask);
  const exitRoute = bfsPath(run.maze, run.start.x, run.start.y, run.exit.x, run.exit.y);
  for (const step of exitRoute.slice(0, Math.floor(exitRoute.length * exitFraction))) {
    revealAroundLantern(run, step.x, step.y);
  }
  const dist = bfsDistances(run.maze, run.start.x, run.start.y);
  const floors = collectFloorTiles(run.maze)
    .filter((t) => dist[tileIndex(run.maze, t.x, t.y)] > 10)
    .sort((a, b) => (a.x * 31 + a.y * 17) % 97 - ((b.x * 31 + b.y * 17) % 97));
  for (let i = 0; i < Math.min(extraTargets, floors.length); i += 3) {
    walkAndChart(run, floors[i]);
  }
  run.exploredPct = exploredPercent(run);
}

function placePlayer(run, tile) {
  run.player.x = tile.x; run.player.y = tile.y;
  run.player.px = tile.x; run.player.py = tile.y;
  run.player.facing = 1;
  revealAroundLantern(run, tile.x, tile.y);
}

function placeWardenNear(run, index, offsetX, offsetY, chasing) {
  const warden = run.wardens[index];
  if (!warden) return;
  const tx = run.player.x + offsetX, ty = run.player.y + offsetY;
  const floors = collectFloorTiles(run.maze)
    .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty));
  const spot = floors[0];
  warden.x = spot.x; warden.y = spot.y; warden.px = spot.x; warden.py = spot.y;
  warden.state = chasing ? "chase" : "patrol";
  run.charted[tileIndex(run.maze, spot.x, spot.y)] = 1;
}

function collectKeys(run, count) {
  run.keys.forEach((key, i) => { key.taken = i < count; });
  run.keysHeld = count;
}

function settleRun(game, stats) {
  const run = game.run;
  Object.assign(run, stats);
  run.exploredPct = exploredPercent(run);
  run.score = computeRunScore(run);
}

export function stageShot(game, shotName) {
  game.shotMode = shotName;
  game.mode = "expedition";
  if (shotName === "cover") {
    game.levelIndex = 4; // Violet Deep, 27x19
    const run = startRun(game);
    run.oil = run.oilMax * 0.68;
    chartExpedition(run, 4, 2, 0.45);
    const route = bfsPath(run.maze, run.start.x, run.start.y, run.exit.x, run.exit.y);
    placePlayer(run, route[Math.floor(route.length * 0.52)]);
    collectKeys(run, 2);
    placeWardenNear(run, 0, -5, 3, false);
    placeWardenNear(run, 1, 7, -4, false);
    run.chalkMarks.add(`${run.player.x + 3},${run.player.y - 2}`);
    run.chalkMarks.add(`${run.start.x + 3},${run.start.y + 2}`);
    const lastKey = run.keys.find((k) => !k.taken);
    run.pulseTarget = { ...lastKey, label: "KEY" };
    run.pulseTimer = 1.4;
    settleRun(game, { time: 107, steps: 186, hearts: 3, chalk: 4 });
    setMessage(game, "2 of 3 keys found — compass points to the last key. EXIT gate still locked.", 99);
    game.screen = "playing";
  } else if (shotName === "late") {
    game.levelIndex = 10; // Warden's Hollow, 37x25, five wardens
    const run = startRun(game);
    run.oil = run.oilMax * 0.27;
    chartExpedition(run, 22, 2, 0.7);
    const route = bfsPath(run.maze, run.start.x, run.start.y, run.exit.x, run.exit.y);
    placePlayer(run, route[Math.floor(route.length * 0.63)]);
    collectKeys(run, 2);
    placeWardenNear(run, 0, 4, 1, true);
    placeWardenNear(run, 1, -6, -3, false);
    placeWardenNear(run, 2, 8, 5, false);
    run.pulseTarget = { ...run.exit, label: "EXIT" };
    run.pulseTimer = 1.2;
    settleRun(game, { time: 192, steps: 342, hearts: 2, chalk: 2 });
    setMessage(game, "A warden has your light! Oil low — dash for the flask, or break line of sight.", 99);
    game.screen = "playing";
  } else if (shotName === "map") {
    game.levelIndex = 6; // Thornwood Vault
    game.progress = {
      unlocked: 9,
      medals: {
        0: ["escape", "swift", "charted"], 1: ["escape", "swift", "charted"],
        2: ["escape", "charted"], 3: ["escape", "swift"],
        4: ["escape", "charted"], 5: ["escape"], 6: ["escape", "swift"],
      },
      bestScore: {}, finished: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true },
    };
    const run = startRun(game);
    run.oil = run.oilMax * 0.74;
    chartExpedition(run, 12, 2, 0.6);
    const route = bfsPath(run.maze, run.start.x, run.start.y, run.exit.x, run.exit.y);
    placePlayer(run, route[Math.floor(route.length * 0.7)]);
    collectKeys(run, 2);
    settleRun(game, { time: 121, steps: 264, hearts: 3, chalk: 3 });
    game.screen = "atlas";
  } else if (shotName === "finish") {
    game.levelIndex = 4;
    const run = startRun(game);
    run.oil = run.oilMax * 0.58;
    chartExpedition(run, 90, 3, 1);
    placePlayer(run, run.exit);
    collectKeys(run, 3);
    settleRun(game, { time: 96, steps: 231, hearts: 3, chalk: 3 });
    finishRun(game);
    game.screen = "complete";
  } else {
    game.levelIndex = 0;
    startRun(game);
    game.screen = "menu";
  }
  return game;
}
