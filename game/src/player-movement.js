// Grid movement with smooth interpolation: a key press answers at once (the
// sprite leans into the step), dashing trades oil for speed, and a mouse
// click queues a BFS route the lantern-bearer walks tile by tile.

import { isFloor, bfsPath } from "./maze-generator.js";

export const WALK_TILES_PER_SECOND = 6.2;
export const DASH_TILES_PER_SECOND = 10.5;

export function directionFromKeys(keysHeld) {
  let dx = 0, dy = 0;
  if (keysHeld.has("left")) dx -= 1;
  if (keysHeld.has("right")) dx += 1;
  if (keysHeld.has("up")) dy -= 1;
  if (keysHeld.has("down")) dy += 1;
  if (dx !== 0 && dy !== 0) dy = 0; // corridors are cardinal; horizontal wins ties
  return { dx, dy };
}

export function queueClickRoute(run, targetX, targetY) {
  const path = bfsPath(run.maze, run.player.x, run.player.y, targetX, targetY).slice(1);
  run.clickPath = path;
  return path.length;
}

// Advance the player. Returns events the main loop turns into sound and score:
// stepped (entered a new tile), bumped (walked into stone), dashing.
export function updatePlayerMovement(run, dt, keysHeld, dashHeld) {
  const player = run.player;
  const events = { stepped: false, bumped: false, dashing: false, moving: false };
  const speed = (dashHeld ? DASH_TILES_PER_SECOND : WALK_TILES_PER_SECOND) *
    (run.slowTimer > 0 ? 0.45 : 1);
  events.dashing = dashHeld;

  // Keyboard intent cancels a queued click route.
  const intent = directionFromKeys(keysHeld);
  if (intent.dx !== 0 || intent.dy !== 0) run.clickPath = [];

  if (player.px === player.x && player.py === player.y) {
    let step = null;
    if (intent.dx !== 0 || intent.dy !== 0) {
      step = { x: player.x + intent.dx, y: player.y + intent.dy };
      player.facing = intent.dx !== 0 ? intent.dx : player.facing;
      if (!isFloor(run.maze, step.x, step.y)) { events.bumped = true; step = null; }
    } else if (run.clickPath.length > 0) {
      step = run.clickPath[0];
      if (Math.abs(step.x - player.x) + Math.abs(step.y - player.y) !== 1) run.clickPath = [];
      else run.clickPath.shift();
      if (step && step.x !== player.x) player.facing = step.x > player.x ? 1 : -1;
    }
    if (step) {
      player.x = step.x;
      player.y = step.y;
      run.steps += 1;
      events.stepped = true;
    }
  }

  // Glide the sprite toward its tile; arriving early keeps turns snappy.
  const dx = player.x - player.px, dy = player.y - player.py;
  const distance = Math.hypot(dx, dy);
  if (distance > 0.001) {
    events.moving = true;
    const travel = Math.min(distance, speed * dt);
    player.px += (dx / distance) * travel;
    player.py += (dy / distance) * travel;
    if (Math.hypot(player.x - player.px, player.y - player.py) < 0.02) {
      player.px = player.x;
      player.py = player.y;
    }
  }
  player.moving = events.moving;
  return events;
}
