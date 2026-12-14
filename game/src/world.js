// world.js — nine connected regions, one seeded quest, one true clue, gear before its gate.
import { makeRng } from "./rng.js";
import { makeEnemy } from "./enemies.js";

export const W = 36;
export const H = 17;

const REGION_PLAN = [
  { name: "Pine Gate",      gear: "rope",     foes: ["goat", "marmot"], gate: null },
  { name: "Scree Steps",    gear: "pitons",   foes: ["marmot", "crow"], gate: "chasm" },
  { name: "The Wind Col",   gear: "crampons", foes: ["goat", "crow"],   gate: "wind" },
  { name: "Icefall",        gear: "lantern",  foes: ["imp", "goat"],    gate: "icewall" },
  { name: "Dark Hollow",    gear: "salt",     foes: ["wolf", "imp"],    gate: "dark" },
  { name: "Shrine Hollow",  gear: "bell",     foes: ["imp", "wolf"],    gate: "ward" },
  { name: "Beast Ledge",    gear: "axe",      foes: ["wolf", "goat"],   gate: "beastgate" },
  { name: "The High Col",   gear: null,       foes: ["crow", "imp"],    gate: null },
  { name: "The Summit",     gear: null,       foes: [],                 gate: null },
];

const QUESTS = {
  relic: { title: "Recover the Sun Relic (&) from the Summit, then come back down",
           clue: "the relic waits where the wind stops: region 9, past every gate" },
  curse: { title: "Break the curse stone (!) on the Summit with salt, then come back down",
           clue: "salt breaks what prayer could not: carry the pouch to region 9" },
  beast: { title: "Drive out the Beast (Y) from the Summit, then come back down",
           clue: "the Beast hates the goat bell's voice: ring it, then strike" },
};

function blankGrid(rng, regionIndex) {
  const grid = [];
  for (let y = 0; y < H; y += 1) {
    const row = [];
    for (let x = 0; x < W; x += 1) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? "#" : (rng.chance(0.16) ? "#" : "."));
    }
    grid.push(row);
  }
  // Carve a winding guaranteed path west -> east, protected from dressing.
  const pathTiles = new Set();
  let y = Math.floor(H / 2);
  for (let x = 1; x < W - 1; x += 1) {
    grid[y][x] = ".";
    pathTiles.add(`${x},${y}`);
    grid[y - 1][x] = grid[y - 1][x] === "#" && rng.chance(0.5) ? "." : grid[y - 1][x];
    grid[y + 1][x] = grid[y + 1][x] === "#" && rng.chance(0.5) ? "." : grid[y + 1][x];
    if (rng.chance(0.35)) y = Math.max(2, Math.min(H - 3, y + rng.pick([-1, 1])));
  }
  // Theme dressing that is also terrain: it changes how a fight plays.
  const dress = [
    ["T", 0.10], [":", 0.14], ["^", 0.05], ["=", 0.30], ["T", 0.03],
    ["^", 0.06], [":", 0.10], ["=", 0.16], ["^", 0.10],
  ][regionIndex];
  for (let yy = 1; yy < H - 1; yy += 1) {
    for (let xx = 1; xx < W - 1; xx += 1) {
      if (pathTiles.has(`${xx},${yy}`)) continue;
      if (grid[yy][xx] === "." && rng.chance(dress[1])) grid[yy][xx] = dress[0];
      if (grid[yy][xx] === "." && rng.chance(0.03)) grid[yy][xx] = "~";
      if (grid[yy][xx] === "." && rng.chance(0.02)) grid[yy][xx] = " ";
    }
  }
  grid[Math.floor(H / 2)][0] = "<";
  grid[Math.floor(H / 2)][W - 1] = ">";
  grid[Math.floor(H / 2)][1] = ".";
  grid[Math.floor(H / 2)][W - 2] = ".";
  for (let yy = Math.min(y, Math.floor(H / 2)); yy <= Math.max(y, Math.floor(H / 2)); yy += 1) {
    grid[yy][W - 4] = ".";
    grid[yy][2] = ".";
  }
  grid[Math.floor(H / 2)][W - 3] = ".";
  grid[Math.floor(H / 2)][W - 4] = ".";
  return grid;
}

function reachableTiles(grid) {
  const seen = new Set([`1,${Math.floor(H / 2)}`]);
  const queue = [[1, Math.floor(H / 2)]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1 || seen.has(`${nx},${ny}`)) continue;
      if (["#", "^", "T", " "].includes(grid[ny][nx])) continue;
      seen.add(`${nx},${ny}`);
      queue.push([nx, ny]);
    }
  }
  return [...seen].map((k) => k.split(",").map(Number)).filter(([x]) => x >= 3 && x <= W - 4);
}

function freeTile(rng, grid, taken) {
  const open = reachableTiles(grid).filter(([x, y]) => grid[y][x] === "." && !taken.has(`${x},${y}`));
  if (open.length) {
    const [x, y] = rng.pick(open);
    taken.add(`${x},${y}`);
    return { x, y };
  }
  return { x: 3, y: Math.floor(H / 2) };
}

export function buildWorld(seed) {
  const rng = makeRng(`mountain:${seed}`);
  const questId = rng.pick(Object.keys(QUESTS));
  const regions = REGION_PLAN.map((plan, index) => {
    const r = makeRng(`mountain:${seed}:region:${index}`);
    const grid = blankGrid(r, index);
    const taken = new Set();
    const region = { index, name: plan.name, grid, gate: plan.gate, items: [], foes: [], changed: false };
    if (plan.gate) grid[Math.floor(H / 2)][W - 3] = "G";
    if (plan.gear) {
      const at = freeTile(r, grid, taken);
      region.items.push({ kind: "gear", id: plan.gear, ...at });
    }
    const snack = freeTile(r, grid, taken);
    region.items.push({ kind: "supply", id: "supply", ...snack });
    for (const foe of plan.foes) {
      const at = freeTile(r, grid, taken);
      region.foes.push(makeEnemy(foe, at.x, at.y, index));
    }
    return region;
  });
  // The true clue stands in region 1 where every run must pass it.
  regions[0].items.push({ kind: "clue", id: "clue", x: 5, y: Math.floor(H / 2) - 2 });
  regions[0].grid[Math.floor(H / 2) - 2][5] = ".";
  // Summit objective.
  const summit = regions[8];
  const ox = W - 6;
  const oy = Math.floor(H / 2);
  summit.grid[oy][ox] = ".";
  if (questId === "beast") summit.foes.push(makeEnemy("yeti", ox, oy, 8));
  else summit.items.push({ kind: "objective", id: questId, x: ox, y: oy });
  return { seed, questId, quest: QUESTS[questId], regions };
}

export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return "#";
  return region.grid[y][x];
}

export const SOLID = new Set(["#", "^", "T"]);
