// The expedition table: 12 named labyrinths that grow larger, darker and better
// guarded, plus the 4 modes and the 36 medals (3 per labyrinth) they feed.

// Palette keys: deep = unexplored dark, floor/wall = explored stone, litFloor/litWall
// = inside the lantern radius, accent = torches and trim, exit = the gate colour.
export const LABYRINTHS = [
  { name: "Ember Cellar",    cols: 21, rows: 15, keys: 1, wardens: 0, traps: 2,  flasks: 3, oil: 150, braid: 0.10, par: 55,
    palette: { deep: "#0a0d12", floor: "#2b2f38", wall: "#454b5c", litFloor: "#8a7a5c", litWall: "#b09a72", accent: "#ffb347", exit: "#7dff9a" } },
  { name: "Mosslight Halls", cols: 23, rows: 15, keys: 2, wardens: 1, traps: 3,  flasks: 3, oil: 155, braid: 0.10, par: 70,
    palette: { deep: "#07100c", floor: "#22352a", wall: "#38543f", litFloor: "#7d9b6a", litWall: "#a3c48a", accent: "#ffd166", exit: "#8affc1" } },
  { name: "Drowned Archive", cols: 25, rows: 17, keys: 2, wardens: 1, traps: 5,  flasks: 3, oil: 160, braid: 0.12, par: 85,
    palette: { deep: "#060d16", floor: "#1f3045", wall: "#33506e", litFloor: "#6d8fae", litWall: "#93b8d4", accent: "#ffc46b", exit: "#7dffce" } },
  { name: "Copper Warren",   cols: 25, rows: 19, keys: 2, wardens: 2, traps: 6,  flasks: 4, oil: 165, braid: 0.12, par: 95,
    palette: { deep: "#120a07", floor: "#3a2a20", wall: "#5c4230", litFloor: "#a67c52", litWall: "#c99a68", accent: "#ffcf7d", exit: "#9dff7d" } },
  { name: "Violet Deep",     cols: 27, rows: 19, keys: 3, wardens: 2, traps: 7,  flasks: 4, oil: 170, braid: 0.14, par: 110,
    palette: { deep: "#0d0716", floor: "#2e2145", wall: "#48356b", litFloor: "#7d68a8", litWall: "#a58cc9", accent: "#ffd166", exit: "#8affff" } },
  { name: "Salt Catacombs",  cols: 29, rows: 19, keys: 3, wardens: 2, traps: 9,  flasks: 4, oil: 170, braid: 0.14, par: 120,
    palette: { deep: "#0c0f10", floor: "#33393b", wall: "#515c5e", litFloor: "#9aa5a3", litWall: "#c3ccc9", accent: "#ffb347", exit: "#7dff9a" } },
  { name: "Thornwood Vault", cols: 29, rows: 21, keys: 3, wardens: 3, traps: 10, flasks: 4, oil: 175, braid: 0.15, par: 135,
    palette: { deep: "#081108", floor: "#24381f", wall: "#3c5c33", litFloor: "#74975c", litWall: "#9cbd7e", accent: "#ffe08a", exit: "#a8ff7d" } },
  { name: "Ashen Foundry",   cols: 31, rows: 21, keys: 3, wardens: 3, traps: 12, flasks: 5, oil: 180, braid: 0.16, par: 150,
    palette: { deep: "#100808", floor: "#3d2626", wall: "#5f3a36", litFloor: "#a06a5c", litWall: "#c48d76", accent: "#ffc46b", exit: "#8affc1" } },
  { name: "Moonwell Spiral", cols: 33, rows: 23, keys: 3, wardens: 3, traps: 13, flasks: 5, oil: 185, braid: 0.16, par: 165,
    palette: { deep: "#070b18", floor: "#232c4d", wall: "#39477a", litFloor: "#6d7fb3", litWall: "#95a7d4", accent: "#ffe9a8", exit: "#7dffce" } },
  { name: "Gilded Ossuary",  cols: 35, rows: 23, keys: 3, wardens: 4, traps: 15, flasks: 5, oil: 190, braid: 0.17, par: 180,
    palette: { deep: "#120e05", floor: "#3d3319", wall: "#5f5127", litFloor: "#a68d4d", litWall: "#c9b06e", accent: "#ffd166", exit: "#9dff7d" } },
  { name: "Warden's Hollow", cols: 37, rows: 25, keys: 3, wardens: 5, traps: 17, flasks: 6, oil: 195, braid: 0.18, par: 200,
    palette: { deep: "#0a0710", floor: "#2c2438", wall: "#463a5c", litFloor: "#77689c", litWall: "#9d8cc0", accent: "#ffb347", exit: "#8affff" } },
  { name: "The Last Lantern", cols: 41, rows: 27, keys: 3, wardens: 6, traps: 20, flasks: 6, oil: 210, braid: 0.20, par: 230,
    palette: { deep: "#05070d", floor: "#1d2738", wall: "#30425e", litFloor: "#5f7ba3", litWall: "#87a6cc", accent: "#ffd98a", exit: "#7dff9a" } },
];

export const GAME_MODES = [
  { id: "expedition", label: "EXPEDITION", blurb: "All 12 labyrinths in order. Earn the 36 medals." },
  { id: "timetrial",  label: "TIME TRIAL", blurb: "One labyrinth against a hard countdown. Score is king." },
  { id: "endless",    label: "ENDLESS DESCENT", blurb: "Deeper, larger, darker — until the oil or the wardens win." },
  { id: "daily",      label: "DAILY SEED", blurb: "Today's labyrinth, the same for every lantern-bearer." },
];

// Three medals per labyrinth: finish it, beat par, and chart almost all of it.
export const MEDAL_KINDS = [
  { id: "escape",   label: "Escape",   test: (run) => run.finished },
  { id: "swift",    label: "Swift",    test: (run, level) => run.finished && run.time <= level.par },
  { id: "charted",  label: "Charted",  test: (run) => run.finished && run.exploredPct >= 80 },
];

export function medalCountFor(progress) {
  let total = 0;
  for (const entry of Object.values(progress.medals || {})) total += entry.length;
  return total;
}

export function medalsEarnedOnRun(run, levelIndex) {
  const level = LABYRINTHS[levelIndex];
  if (!level) return [];
  return MEDAL_KINDS.filter((kind) => kind.test(run, level)).map((kind) => kind.id);
}

// Endless Descent synthesises a labyrinth definition from the depth reached.
export function endlessLabyrinth(depth) {
  const base = LABYRINTHS[Math.min(depth, LABYRINTHS.length - 1)];
  const grow = Math.max(0, depth - 3);
  return {
    ...base,
    name: `Descent Depth ${depth + 1}`,
    cols: Math.min(45, base.cols + grow * 2),
    rows: Math.min(31, base.rows + grow),
    wardens: Math.min(8, base.wardens + Math.floor(depth / 2)),
    traps: base.traps + depth * 2,
    oil: base.oil + depth * 6,
    par: base.par + depth * 15,
  };
}
