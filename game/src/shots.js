// shots.js — screenshot scenes staged by an autopilot playing the real rules, never faked state.
import { act, regionOf, intentTiles } from "./engine.js";
import { tileAt, SOLID, W, H } from "./world.js";
import { GATE_NEEDS } from "./gear.js";

const DIRS = [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]];

function passable(state, x, y, avoidHazards = true) {
  const region = regionOf(state);
  const tile = tileAt(region, x, y);
  if (avoidHazards && (tile === "~" || (tile === "=" && !state.gear.has("crampons")))) return false;
  if (SOLID.has(tile)) return false;
  if (tile === " " && !state.gear.has("rope")) return false;
  if (tile === "G" && !state.gear.has(GATE_NEEDS[region.gate])) return false;
  if (region.foes.some((f) => f.hp > 0 && f.x === x && f.y === y)) return false;
  return true;
}

function pathStep(state, tx, ty, avoidHazards = true) {
  const key = (x, y) => `${x},${y}`;
  const prev = new Map([[key(state.x, state.y), null]]);
  const queue = [[state.x, state.y]];
  const danger = intentTiles(state);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const [name, dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(key(nx, ny))) continue;
      if (!passable(state, nx, ny, avoidHazards) && !(nx === tx && ny === ty)) continue;
      if (avoidHazards && (state._trail || []).includes(`${state.region}:${nx},${ny}`) && !(nx === tx && ny === ty)) continue;
      prev.set(key(nx, ny), { from: key(x, y), name });
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(key(tx, ty))) return avoidHazards ? pathStep(state, tx, ty, false) : null;
  let cursor = key(tx, ty);
  let first = null;
  while (prev.get(cursor)) { first = prev.get(cursor).name; cursor = prev.get(cursor).from; }
  void danger;
  return first;
}

export function autopilotStep(state) {
  if (state.over) return;
  state._trail = state._trail || [];
  state._trail.push(`${state.region}:${state.x},${state.y}`);
  if (state._trail.length > 14) state._trail.shift();
  const region = regionOf(state);
  const foes = region.foes.filter((f) => f.hp > 0);
  const adjacent = foes.find((f) => Math.abs(f.x - state.x) + Math.abs(f.y - state.y) === 1);
  if (state.hp <= 8 && state.supplies > 0) return act(state, "eat");
  const beast = foes.find((f) => f.kind === "yeti");
  if (beast && !beast.bellRung && state.gear.has("bell")) return act(state, "gear4");
  if (adjacent && adjacent.kind !== "marmot") {
    if (state.gear.has("bell") && ["goat", "wolf"].includes(adjacent.kind) && !state.cooldowns.bell) return act(state, "gear4");
    if (state.gear.has("lantern") && foes.length > 1 && !state.cooldowns.lantern) return act(state, "gear3");
    if (state.gear.has("pitons") && !state.cooldowns.pitons && state.hp <= 7) return act(state, "gear2");
    const dir = DIRS.find(([, dx, dy]) => state.x + dx === adjacent.x && state.y + dy === adjacent.y);
    return act(state, dir[0]);
  }
  let target = null;
  const gearItem = region.items.find((i) => i.kind === "gear" && !state.gear.has(i.id));
  const objective = region.items.find((i) => i.kind === "objective");
  if (!state.questDone && gearItem) target = gearItem;
  else if (!state.questDone && objective) target = objective;
  else if (!state.questDone && beast) target = beast;
  else if (!state.questDone) target = { x: W - 1, y: Math.floor(H / 2) };
  else target = { x: 0, y: Math.floor(H / 2) };
  if (state.x === 0) return act(state, "left");
  if (!state.questDone && state.x === W - 1) return act(state, "right");
  const step = pathStep(state, target.x, target.y);
  if (step) return act(state, step);
  // Blocked by a foe on the only path: fight through.
  const blocker = foes.sort((a, b) =>
    (Math.abs(a.x - state.x) + Math.abs(a.y - state.y)) - (Math.abs(b.x - state.x) + Math.abs(b.y - state.y)))[0];
  if (blocker) {
    const step2 = pathStep(state, blocker.x, blocker.y);
    if (step2) return act(state, step2);
  }
  return act(state, "wait");
}

export function stageShot(name, state) {
  let guard = 0;
  if (name === "pass") {
    while (guard++ < 60 && !(state.x === 5 && state.y === Math.floor(H / 2) - 2)) {
      const step = pathStep(state, 5, Math.floor(H / 2) - 2);
      if (!step) break;
      act(state, step);
    }
    return state;
  }
  if (name === "cover") {
    while (guard++ < 400 && !state.over) {
      const foes = regionOf(state).foes.filter((f) => f.hp > 0);
      const near = foes.some((f) => Math.abs(f.x - state.x) + Math.abs(f.y - state.y) <= 5);
      if (state.region >= 4 && near && state.gear.size >= 4) break;
      autopilotStep(state);
    }
    return state;
  }
  if (name === "return") {
    while (guard++ < 1500 && !state.over) {
      const foes = regionOf(state).foes.filter((f) => f.hp > 0);
      const near = foes.some((f) => Math.abs(f.x - state.x) + Math.abs(f.y - state.y) <= 7);
      if (state.questDone && state.region <= 4 && near && state.x < 30) break;
      autopilotStep(state);
    }
    return state;
  }
  if (name === "end") {
    while (guard++ < 2500 && !state.over) autopilotStep(state);
    return state;
  }
  return state;
}
