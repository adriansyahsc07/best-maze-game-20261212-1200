// Wardens patrol between far corners, but the lantern betrays you: step into
// their sight and they pathfind straight at the light, BFS through the maze.

import { bfsPath, bfsDistances, tileIndex, collectFloorTiles } from "./maze-generator.js";

const WARDEN_STEP_SECONDS = 0.34;
const WARDEN_SIGHT_TILES = 6;

export function wardenCanSeePlayer(run, warden) {
  const dx = run.player.x - warden.x, dy = run.player.y - warden.y;
  const distance = Math.hypot(dx, dy);
  if (distance > WARDEN_SIGHT_TILES) return false;
  // Sight is generous in corridors but the lantern glow carries around one bend:
  // use true path distance so walls still matter.
  const path = bfsPath(run.maze, warden.x, warden.y, run.player.x, run.player.y);
  return path.length > 0 && path.length - 1 <= WARDEN_SIGHT_TILES + 2;
}

function pickPatrolTarget(run, warden, rng) {
  const dist = bfsDistances(run.maze, warden.x, warden.y);
  const far = collectFloorTiles(run.maze)
    .filter((t) => dist[tileIndex(run.maze, t.x, t.y)] >= 8);
  if (far.length === 0) return warden.home;
  return far[Math.floor(rng() * far.length)];
}

export function updateWardens(run, dt, rng, onCatch) {
  let anyChasing = false;
  for (const warden of run.wardens) {
    warden.stepTimer -= dt;
    const sees = wardenCanSeePlayer(run, warden);
    if (sees) { warden.state = "chase"; warden.alert = 1; }
    else if (warden.state === "chase") { warden.state = "patrol"; warden.path = []; }
    if (warden.state === "chase") anyChasing = true;
    warden.alert = Math.max(0, warden.alert - dt * 0.4);

    if (warden.stepTimer > 0) continue;
    warden.stepTimer = warden.state === "chase" ? WARDEN_STEP_SECONDS * 0.78 : WARDEN_STEP_SECONDS;

    if (warden.state === "chase") {
      warden.path = bfsPath(run.maze, warden.x, warden.y, run.player.x, run.player.y).slice(1);
    } else if (warden.path.length === 0) {
      const target = pickPatrolTarget(run, warden, rng);
      warden.path = bfsPath(run.maze, warden.x, warden.y, target.x, target.y).slice(1);
    }
    const next = warden.path.shift();
    if (next) {
      warden.facing = next.x > warden.x ? 1 : next.x < warden.x ? -1 : warden.facing;
      warden.x = next.x;
      warden.y = next.y;
    }
    if (warden.x === run.player.x && warden.y === run.player.y) onCatch(warden);
  }
  return anyChasing;
}

export function smoothWardenPositions(run, dt) {
  for (const warden of run.wardens) {
    const blend = Math.min(1, dt * 9);
    warden.px += (warden.x - warden.px) * blend;
    warden.py += (warden.y - warden.py) * blend;
  }
}
