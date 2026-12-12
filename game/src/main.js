// Lanternfall's main loop: update the counted run (time, steps, oil, wardens),
// turn tile events into pickups, traps and the gate, and draw every screen.

import { createGame, startRun, finishRun, failRun, setMessage, computeRunScore } from "./game-state.js";
import { LABYRINTHS, GAME_MODES } from "./levels-and-medals.js";
import { drawMazeBoard, screenToTile, LAYOUT } from "./render-maze.js";
import { drawTopBar, drawSidebar } from "./hud-and-minimap.js";
import {
  drawMenuScreen, drawAtlasScreen, drawCompleteScreen,
  drawGameOverScreen, drawPauseScreen,
} from "./screens-and-menus.js";
import { updatePlayerMovement, queueClickRoute } from "./player-movement.js";
import { updateWardens, smoothWardenPositions } from "./warden-ai.js";
import { revealAroundLantern, exploredPercent, burnLanternOil } from "./lantern-fog.js";
import { isFloor } from "./maze-generator.js";
import { attachInputControls } from "./input-controls.js";
import { wakeAudio, lanternSounds } from "./audio-synth.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("lanternfall-canvas");
const ctx = canvas.getContext("2d");
const game = createGame();
game.dashHeld = false;
let wardenWarnCooldown = 0;
let gateWarnCooldown = 0;

function beginSelectedMode() {
  if (game.mode === "endless") game.depth = 0;
  if (game.mode === "daily") game.levelIndex = 6;
  game.runSeedBase = Math.floor(Math.random() * 1e9);
  startRun(game);
  lanternSounds.compassPulse();
}

function advanceAfterFinish() {
  if (game.mode === "endless") {
    game.depth += 1;
    startRun(game, { keepTotal: true });
  } else if (game.mode === "expedition" && game.levelIndex < LABYRINTHS.length - 1) {
    game.levelIndex += 1;
    startRun(game, { keepTotal: true });
  } else if (game.mode === "timetrial") {
    game.runSeedBase = Math.floor(Math.random() * 1e9);
    startRun(game, { keepTotal: true });
  } else {
    game.screen = "menu";
  }
}

function handleButtonAction(action) {
  if (action.startsWith("mode:")) {
    game.mode = action.slice(5);
    lanternSounds.menuMove();
  } else if (action.startsWith("level:")) {
    game.levelIndex = Number(action.slice(6));
    game.mode = "expedition";
    lanternSounds.menuMove();
  } else if (action === "start") beginSelectedMode();
  else if (action === "next") advanceAfterFinish();
  else if (action === "retry") { game.runSeedBase = Math.floor(Math.random() * 1e9); startRun(game); }
  else if (action === "resume") game.screen = "playing";
  else if (action === "back") game.screen = game.run ? "playing" : "menu";
  else if (action === "menu") game.screen = "menu";
}

function compassPulse() {
  const run = game.run;
  if (game.screen !== "playing" || !run || run.pulseCooldown > 0) return;
  const remaining = run.keys.filter((k) => !k.taken);
  const target = remaining.length > 0
    ? remaining.sort((a, b) =>
        Math.hypot(a.x - run.player.x, a.y - run.player.y) -
        Math.hypot(b.x - run.player.x, b.y - run.player.y))[0]
    : run.exit;
  run.pulseTarget = { x: target.x, y: target.y, label: remaining.length > 0 ? "KEY" : "EXIT" };
  run.pulseTimer = 2.4;
  run.pulseCooldown = 8;
  revealAroundLantern(run, run.player.x, run.player.y);
  run.exploredPct = exploredPercent(run);
  lanternSounds.compassPulse();
  setMessage(game, remaining.length > 0
    ? "Compass pulse: the cyan arrow points to the nearest key."
    : "Compass pulse: all keys held — the arrow points to the EXIT gate.");
}

function chalkMark() {
  const run = game.run;
  if (game.screen !== "playing" || !run) return;
  const mark = `${run.player.x},${run.player.y}`;
  if (run.chalkMarks.has(mark)) { setMessage(game, "Already chalked — this junction is marked."); return; }
  if (run.chalk <= 0) { setMessage(game, "No chalk left. Find a white chalk pile."); return; }
  run.chalkMarks.add(mark);
  run.chalk -= 1;
  lanternSounds.chalkMark();
  setMessage(game, `Chalk X left here. ${run.chalk} marks remain.`);
}

function onWardenCatch(warden) {
  const run = game.run;
  if (run.hurtTimer > 0 || game.screen !== "playing") return;
  run.hearts -= 1;
  run.caughtCount += 1;
  run.hurtTimer = 2;
  run.oil = Math.max(0, run.oil - 14);
  lanternSounds.caught();
  // The warden recoils to its home corner, buying a breath to escape.
  warden.x = warden.home.x; warden.y = warden.home.y;
  warden.px = warden.x; warden.py = warden.y;
  warden.path = []; warden.state = "patrol";
  if (run.hearts <= 0) {
    failRun(game, "The wardens snuffed the lantern. The labyrinth keeps its keys tonight.");
    lanternSounds.gameOver();
  } else {
    setMessage(game, `Caught! A heart and a splash of oil lost — ${run.hearts} hearts remain.`);
  }
}

function checkTileEvents() {
  const run = game.run;
  const { x, y } = run.player;
  for (const key of run.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      run.keysHeld += 1;
      lanternSounds.pickupKey();
      if (run.keysHeld >= run.keysNeeded) {
        lanternSounds.gateUnlocked();
        setMessage(game, "Last key! The EXIT gate swings open — follow the green beacon.", 6);
      } else {
        setMessage(game, `Key ${run.keysHeld}/${run.keysNeeded}. ${run.keysNeeded - run.keysHeld} still hidden in dead ends.`);
      }
    }
  }
  for (const flask of run.flasks) {
    if (!flask.taken && flask.x === x && flask.y === y) {
      flask.taken = true;
      run.oil = Math.min(run.oilMax, run.oil + 42);
      lanternSounds.pickupFlask();
      setMessage(game, "Oil flask! The lantern flares brighter and sees farther.");
    }
  }
  for (const pile of run.chalkPiles) {
    if (!pile.taken && pile.x === x && pile.y === y) {
      pile.taken = true;
      run.chalk += 4;
      lanternSounds.pickupChalk();
      setMessage(game, `Chalk found — ${run.chalk} marks in the pouch.`);
    }
  }
  for (const trap of run.traps) {
    if (!trap.sprung && trap.x === x && trap.y === y) {
      trap.sprung = true;
      run.slowTimer = 1.6;
      run.oil = Math.max(0, run.oil - 8);
      lanternSounds.trapSprung();
      setMessage(game, "Spike trap! Slowed, and oil splashed from the lantern.");
    }
  }
  if (x === run.exit.x && y === run.exit.y) {
    if (run.keysHeld >= run.keysNeeded) {
      finishRun(game);
      lanternSounds.finishFanfare();
    } else if (gateWarnCooldown <= 0) {
      gateWarnCooldown = 2.5;
      lanternSounds.gateLocked();
      setMessage(game, `The EXIT gate is padlocked — ${run.keysNeeded - run.keysHeld} key(s) still out there.`);
    }
  }
}

function updateRun(dt) {
  const run = game.run;
  run.time += dt;
  if (run.countdown !== null) {
    run.countdown -= dt;
    if (run.countdown <= 0) {
      failRun(game, "Time Trial over — the countdown reached zero with the gate still shut.");
      lanternSounds.gameOver();
      return;
    }
  }
  run.pulseTimer = Math.max(0, run.pulseTimer - dt);
  run.pulseCooldown = Math.max(0, run.pulseCooldown - dt);
  run.hurtTimer = Math.max(0, run.hurtTimer - dt);
  run.slowTimer = Math.max(0, run.slowTimer - dt);
  wardenWarnCooldown = Math.max(0, wardenWarnCooldown - dt);
  gateWarnCooldown = Math.max(0, gateWarnCooldown - dt);
  if (game.messageTimer > 0) game.messageTimer -= dt;

  const events = updatePlayerMovement(run, dt, game.keysHeld, game.dashHeld);
  if (events.bumped) lanternSounds.bumpWall();
  if (events.stepped) {
    lanternSounds.step();
    revealAroundLantern(run, run.player.x, run.player.y);
    run.exploredPct = exploredPercent(run);
    checkTileEvents();
    if (game.screen !== "playing") return;
  }
  const stillLit = burnLanternOil(run, dt, events.moving, events.dashing && events.moving);
  if (!stillLit) {
    failRun(game, "The lantern oil ran dry. A wrong turn too many — the dark closes in.");
    lanternSounds.gameOver();
    return;
  }
  if (run.oil / run.oilMax < 0.25 && !run.lowOilWarned) {
    run.lowOilWarned = true;
    lanternSounds.lowOil();
    setMessage(game, "Oil under 25% — the light is shrinking. Find an orange flask!", 6);
  }
  const chasing = updateWardens(run, dt, Math.random, onWardenCatch);
  smoothWardenPositions(run, dt);
  if (chasing && wardenWarnCooldown <= 0) {
    wardenWarnCooldown = 3;
    lanternSounds.wardenNear();
    setMessage(game, "A warden sees your light — break line of sight or dash!", 3);
  }
  run.score = computeRunScore(run);
}

function draw(now) {
  ctx.fillStyle = "#070b10";
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  if (game.screen === "playing") {
    game.buttons = [];
    drawMazeBoard(ctx, game.run, now);
    drawSidebar(ctx, game);
    drawTopBar(ctx, game);
  } else if (game.screen === "menu") drawMenuScreen(ctx, game, now);
  else if (game.screen === "atlas") drawAtlasScreen(ctx, game, now);
  else if (game.screen === "paused") drawPauseScreen(ctx, game, now);
  else if (game.screen === "complete") drawCompleteScreen(ctx, game, now, false);
  else if (game.screen === "victory") drawCompleteScreen(ctx, game, now, true);
  else if (game.screen === "gameover") drawGameOverScreen(ctx, game, now);
}

attachInputControls(canvas, game, {
  onAnyInput: wakeAudio,
  onCompassPulse: compassPulse,
  onChalkMark: chalkMark,
  onToggleAtlas() {
    if (game.screen === "playing") game.screen = "atlas";
    else if (game.screen === "atlas") game.screen = "playing";
  },
  onTogglePause() {
    if (game.screen === "playing") game.screen = "paused";
    else if (game.screen === "paused") game.screen = "playing";
  },
  onRestart() {
    if (["playing", "paused", "gameover"].includes(game.screen)) {
      game.runSeedBase = Math.floor(Math.random() * 1e9);
      startRun(game);
    }
  },
  onConfirm() {
    if (game.screen === "menu") beginSelectedMode();
    else if (game.screen === "complete" || game.screen === "victory") advanceAfterFinish();
    else if (game.screen === "gameover") { game.runSeedBase = Math.floor(Math.random() * 1e9); startRun(game); }
    else if (game.screen === "paused") game.screen = "playing";
  },
  onModeShortcut(index) {
    if (game.screen === "menu" && GAME_MODES[index]) {
      game.mode = GAME_MODES[index].id;
      lanternSounds.menuMove();
    }
  },
  onLevelStep(step) {
    if (game.screen !== "menu") return;
    const next = game.levelIndex + step;
    if (next >= 0 && next < Math.min(LABYRINTHS.length, game.progress.unlocked)) {
      game.levelIndex = next;
      game.mode = "expedition";
    }
  },
  onCanvasClick(x, y) {
    for (const button of game.buttons) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        handleButtonAction(button.action);
        return;
      }
    }
    if (game.screen === "playing" && game.run) {
      const tile = screenToTile(game.run, x, y);
      if (isFloor(game.run.maze, tile.x, tile.y)) {
        const length = queueClickRoute(game.run, tile.x, tile.y);
        if (length > 0) setMessage(game, `Walking the charted route — ${length} steps. Any key takes back control.`, 2.5);
      }
    }
  },
});

// Boot: a preview labyrinth glows behind the menu, unless a shot is staged.
const params = new URLSearchParams(window.location.search);
if (params.has("shot")) {
  stageShot(game, params.get("shot"));
} else {
  startRun(game);
  game.screen = "menu";
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = game.shotMode ? 0 : Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (game.screen === "playing" && dt > 0) updateRun(dt);
  draw(game.shotMode ? 12.34 : timestamp / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
