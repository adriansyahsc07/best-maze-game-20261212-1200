// The lantern is the map-maker: tiles inside its radius are lit bright, tiles
// it has ever touched stay charted dim, and the rest is honest darkness.
// Oil is the clock that makes a wrong turn cost something real.

import { tileIndex, insideMaze } from "./maze-generator.js";
import { clamp } from "./seeded-random.js";

export function lanternRadiusTiles(oil, oilMax) {
  const fraction = clamp(oil / Math.max(1, oilMax), 0, 1);
  // A full lantern throws light past 4 tiles; a dying one barely 2, so the
  // corridors ahead stay a guess and dead ends can be felt coming.
  return 1.9 + fraction * 2.6;
}

export function revealAroundLantern(run, centreX, centreY) {
  const radius = lanternRadiusTiles(run.oil, run.oilMax) + (run.pulseTimer > 0 ? 2.5 : 0);
  const reach = Math.ceil(radius);
  for (let y = centreY - reach; y <= centreY + reach; y++) {
    for (let x = centreX - reach; x <= centreX + reach; x++) {
      if (!insideMaze(run.maze, x, y)) continue;
      const dx = x - centreX, dy = y - centreY;
      if (dx * dx + dy * dy <= radius * radius) {
        run.charted[tileIndex(run.maze, x, y)] = 1;
      }
    }
  }
  return radius;
}

export function tileLightLevel(run, x, y, playerX, playerY) {
  // 2 = lit now, 1 = charted earlier, 0 = never seen.
  const radius = lanternRadiusTiles(run.oil, run.oilMax) + (run.pulseTimer > 0 ? 2.5 : 0);
  const dx = x - playerX, dy = y - playerY;
  if (dx * dx + dy * dy <= radius * radius) return 2;
  return run.charted[tileIndex(run.maze, x, y)] ? 1 : 0;
}

export function exploredPercent(run) {
  let seen = 0;
  for (let i = 0; i < run.charted.length; i++) if (run.charted[i]) seen++;
  return Math.round((seen / run.charted.length) * 100);
}

export function burnLanternOil(run, dt, moving, dashing) {
  // Standing still still burns; walking burns faster; dashing flares the wick.
  const rate = 0.55 + (moving ? 0.75 : 0) + (dashing ? 1.6 : 0);
  run.oil = Math.max(0, run.oil - rate * dt);
  return run.oil > 0;
}
