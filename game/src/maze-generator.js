// Procedural labyrinth carving: a recursive backtracker over the odd lattice,
// then "braiding" knocks out extra walls so loops give route choices (and escape
// routes from wardens) instead of one forced corridor.

export const TILE_WALL = 1;
export const TILE_FLOOR = 0;
export const CARDINAL_STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function tileIndex(maze, x, y) { return y * maze.cols + x; }
export function insideMaze(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function isFloor(maze, x, y) {
  return insideMaze(maze, x, y) && maze.tiles[tileIndex(maze, x, y)] === TILE_FLOOR;
}

export function generateMaze(cols, rows, braidChance, rng) {
  const tiles = new Uint8Array(cols * rows).fill(TILE_WALL);
  const maze = { cols, rows, tiles };
  const stack = [[1, 1]];
  tiles[tileIndex(maze, 1, 1)] = TILE_FLOOR;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const neighbours = [];
    for (const [dx, dy] of CARDINAL_STEPS) {
      const nx = cx + dx * 2, ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 &&
          tiles[tileIndex(maze, nx, ny)] === TILE_WALL) neighbours.push([nx, ny, dx, dy]);
    }
    if (neighbours.length === 0) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = rng.pick(neighbours);
    tiles[tileIndex(maze, cx + dx, cy + dy)] = TILE_FLOOR;
    tiles[tileIndex(maze, nx, ny)] = TILE_FLOOR;
    stack.push([nx, ny]);
  }
  braidLoopsIntoMaze(maze, braidChance, rng);
  return maze;
}

// Removing walls between two floors turns dead ends into loops: a wrong turn
// can be recovered, but wardens gain shortcuts too.
export function braidLoopsIntoMaze(maze, braidChance, rng) {
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.tiles[tileIndex(maze, x, y)] !== TILE_WALL) continue;
      const horizontal = isFloor(maze, x - 1, y) && isFloor(maze, x + 1, y);
      const vertical = isFloor(maze, x, y - 1) && isFloor(maze, x, y + 1);
      if ((horizontal || vertical) && rng.chance(braidChance)) {
        maze.tiles[tileIndex(maze, x, y)] = TILE_FLOOR;
      }
    }
  }
}

// Breadth-first distances over floor tiles; -1 means unreachable.
export function bfsDistances(maze, startX, startY) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[startX, startY]];
  dist[tileIndex(maze, startX, startY)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of CARDINAL_STEPS) {
      const nx = x + dx, ny = y + dy;
      if (isFloor(maze, nx, ny) && dist[tileIndex(maze, nx, ny)] < 0) {
        dist[tileIndex(maze, nx, ny)] = dist[tileIndex(maze, x, y)] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

export function bfsPath(maze, fromX, fromY, toX, toY) {
  if (!isFloor(maze, toX, toY)) return [];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[fromX, fromY]];
  cameFrom[tileIndex(maze, fromX, fromY)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === toX && y === toY) break;
    for (const [dx, dy] of CARDINAL_STEPS) {
      const nx = x + dx, ny = y + dy;
      if (isFloor(maze, nx, ny) && cameFrom[tileIndex(maze, nx, ny)] === -2) {
        cameFrom[tileIndex(maze, nx, ny)] = tileIndex(maze, x, y);
        queue.push([nx, ny]);
      }
    }
  }
  const target = tileIndex(maze, toX, toY);
  if (cameFrom[target] === -2) return [];
  const path = [];
  for (let at = target; at !== -1; at = cameFrom[at]) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
  }
  return path.reverse();
}

export function countFloorNeighbours(maze, x, y) {
  let count = 0;
  for (const [dx, dy] of CARDINAL_STEPS) if (isFloor(maze, x + dx, y + dy)) count++;
  return count;
}

export function collectFloorTiles(maze) {
  const floors = [];
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (isFloor(maze, x, y)) floors.push({ x, y });
  return floors;
}

// Place the run's furniture: exit at the farthest reachable tile, keys in far
// dead ends (worth detouring for), flasks and traps spread away from the start.
export function placeRunFurniture(maze, level, rng) {
  const start = { x: 1, y: 1 };
  const dist = bfsDistances(maze, start.x, start.y);
  const floors = collectFloorTiles(maze)
    .map((t) => ({ ...t, d: dist[tileIndex(maze, t.x, t.y)] }))
    .filter((t) => t.d > 4);
  const byFar = floors.slice().sort((a, b) => b.d - a.d);
  const exit = { x: byFar[0].x, y: byFar[0].y };
  const used = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const claim = (tile) => { used.add(`${tile.x},${tile.y}`); return { x: tile.x, y: tile.y }; };

  const deadEnds = rng.shuffle(floors.filter((t) => countFloorNeighbours(maze, t.x, t.y) === 1))
    .sort((a, b) => b.d - a.d);
  const keys = [];
  for (const tile of deadEnds) {
    if (keys.length >= level.keys) break;
    if (!used.has(`${tile.x},${tile.y}`) && keys.every((k) => Math.abs(k.x - tile.x) + Math.abs(k.y - tile.y) > 6)) {
      keys.push({ ...claim(tile), taken: false });
    }
  }
  for (const tile of byFar) { // top up from far tiles if dead ends ran short
    if (keys.length >= level.keys) break;
    if (!used.has(`${tile.x},${tile.y}`)) keys.push({ ...claim(tile), taken: false });
  }

  const spread = rng.shuffle(floors.filter((t) => t.d > 8));
  const takeSpread = (count, minGap) => {
    const picked = [];
    for (const tile of spread) {
      if (picked.length >= count) break;
      if (used.has(`${tile.x},${tile.y}`)) continue;
      if (picked.some((p) => Math.abs(p.x - tile.x) + Math.abs(p.y - tile.y) < minGap)) continue;
      picked.push(claim(tile));
    }
    return picked;
  };
  const flasks = takeSpread(level.flasks, 7).map((t) => ({ ...t, taken: false }));
  const traps = takeSpread(level.traps, 4).map((t) => ({ ...t, sprung: false }));
  const wardenSpawns = takeSpread(level.wardens, 9);
  const chalkPiles = takeSpread(4, 8).map((t) => ({ ...t, taken: false }));
  return { start, exit, keys, flasks, traps, wardenSpawns, chalkPiles };
}
