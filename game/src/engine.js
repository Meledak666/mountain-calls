// engine.js — turns, telegraphed foes, terrain that fights back, a pass that changes.
import { buildWorld, tileAt, SOLID, W, H } from "./world.js";
import { GEAR, GATE_NEEDS } from "./gear.js";
import { ENEMIES, makeEnemy } from "./enemies.js";

export function newRun(seed) {
  const world = buildWorld(seed);
  return {
    world, seed, region: 0, x: 2, y: Math.floor(H / 2),
    hp: 16, maxHp: 16, supplies: 4, gear: new Set(), cooldowns: {},
    turns: 0, kills: 0, questDone: false, storm: false, over: false, outcome: "",
    log: [`Seed ${seed}. ${world.quest.title}.`, "The clue stone (*) in Pine Gate tells the truth."],
  };
}

export const regionOf = (s) => s.world.regions[s.region];
const foeAt = (s, x, y) => regionOf(s).foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
const say = (s, text) => { s.log.push(text); if (s.log.length > 30) s.log.shift(); };
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function intentTiles(s) {
  const tiles = new Set();
  for (const foe of regionOf(s).foes) {
    if (foe.hp <= 0 || foe.pinned > 0 || foe.blind > 0 || foe.fleeing) continue;
    if (foe.kind === "goat" && (foe.x === s.x || foe.y === s.y)) {
      const dx = Math.sign(s.x - foe.x), dy = Math.sign(s.y - foe.y);
      for (let i = 1; i <= 5; i += 1) tiles.add(`${foe.x + dx * i},${foe.y + dy * i}`);
    }
    if (foe.kind === "imp" && dist(foe, s) <= 6) tiles.add(`${s.x},${s.y}`);
    if (foe.kind === "crow") tiles.add(`${foe.x + Math.sign(s.x - foe.x)},${foe.y + Math.sign(s.y - foe.y)}`);
  }
  return tiles;
}

function hurt(s, amount, why) {
  if (s.warded) { say(s, `Salt ward turns aside ${why}.`); return; }
  s.hp -= amount;
  say(s, `${why} — ${amount} damage. HP ${Math.max(0, s.hp)}/${s.maxHp}.`);
  if (s.hp <= 0) {
    s.over = true;
    s.outcome = `Died in ${regionOf(s).name} (region ${s.region + 1}/9) on turn ${s.turns}. The mountain keeps the ${s.world.questId}.`;
    say(s, "Death ends the run.");
  }
}

function damageFoe(s, foe, amount, how) {
  foe.hp -= amount;
  if (foe.hp <= 0) {
    s.kills += 1;
    say(s, `${how}: the ${ENEMIES[foe.kind].name} is driven off.`);
    if (foe.kind === "yeti") finishQuest(s, "The Beast crashes away down the far slope. The pass is quiet.");
  } else {
    say(s, `${how}: ${ENEMIES[foe.kind].name} HP ${foe.hp}/${foe.maxHp}.`);
  }
}

function finishQuest(s, text) {
  if (s.questDone) return;
  s.questDone = true;
  s.storm = true;
  say(s, text);
  say(s, "THE PASS HAS CHANGED: storm wind now pushes you back uphill, avalanches block old paths, wolves hunt the descent.");
  for (const region of s.world.regions) {
    region.changed = true;
    let dropped = 0;
    for (let y = 1; y < H - 1 && dropped < 7; y += 1) {
      for (let x = 2; x < W - 2 && dropped < 7; x += 1) {
        if (region.grid[y][x] === "." && (x * 7 + y * 13 + region.index) % 11 === 0) {
          region.grid[y][x] = "^";
          dropped += 1;
        }
      }
    }
  }
  s.world.regions[2].foes.push(makeEnemy("wolf", 20, 8, 2));
  s.world.regions[5].foes.push(makeEnemy("wolf", 18, 8, 5));
}

function pickup(s) {
  const region = regionOf(s);
  const item = region.items.find((i) => i.x === s.x && i.y === s.y);
  if (!item) return;
  if (item.kind === "clue") { say(s, `Clue stone, true as carved: "${s.world.quest.clue}."`); return; }
  region.items = region.items.filter((i) => i !== item);
  if (item.kind === "gear") {
    s.gear.add(item.id);
    say(s, `Took the ${GEAR[item.id].name}: ${GEAR[item.id].verb}.`);
  } else if (item.kind === "supply") {
    s.supplies += 1;
    say(s, `Packed a supply (${s.supplies}). [F] eat to heal 4.`);
  } else if (item.kind === "objective") {
    if (item.id === "relic") finishQuest(s, "You lift the Sun Relic (&). It is warm. Now get it home.");
    if (item.id === "curse") {
      if (s.gear.has("salt")) finishQuest(s, "Salt on the curse stone (!): it cracks like ice on a lake. Broken.");
      else { region.items.push(item); say(s, "The curse stone (!) repels bare hands. It wants salt."); }
    }
  }
}

function stepOnto(s, x, y, dx, dy) {
  const region = regionOf(s);
  const tile = tileAt(region, x, y);
  if (SOLID.has(tile)) { say(s, "Rock and pine say no."); return false; }
  if (tile === "G") {
    const need = GATE_NEEDS[region.gate];
    if (!s.gear.has(need)) {
      say(s, `The ${region.gate} gate bars the way east. It wants: ${GEAR[need].name} (${GEAR[need].glyph}).`);
      return false;
    }
    say(s, `Your ${GEAR[need].name} opens the ${region.gate} gate.`);
    region.grid[y][x] = ".";
  }
  if (tile === " " && !s.gear.has("rope")) {
    hurt(s, 2, "You slip into a chasm and haul yourself back");
    return false;
  }
  s.x = x; s.y = y;
  if (tile === "=" && !s.gear.has("crampons")) {
    let nx = x + dx, ny = y + dy;
    while (tileAt(region, nx, ny) === "=" && !foeAt(s, nx, ny)) { s.x = nx; s.y = ny; nx += dx; ny += dy; }
    if (!SOLID.has(tileAt(region, nx, ny)) && !foeAt(s, nx, ny) && tileAt(region, nx, ny) !== " ") { s.x = nx; s.y = ny; }
    say(s, "Ice! You slide — crampons would have held.");
  }
  if (tile === "~") { s.y = Math.min(H - 2, s.y + 1); say(s, "The stream shoves you downstream."); }
  if (tile === ":") say(s, "Scree shifts underfoot; the foes get a free beat.");
  pickup(s);
  return tile !== ":";
}

function moveFoeToward(s, foe) {
  const dx = Math.sign(s.x - foe.x), dy = Math.sign(s.y - foe.y);
  const options = Math.abs(s.x - foe.x) > Math.abs(s.y - foe.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
  for (const [mx, my] of options) {
    const nx = foe.x + mx, ny = foe.y + my;
    if (!SOLID.has(tileAt(regionOf(s), nx, ny)) && tileAt(regionOf(s), nx, ny) !== " " && !foeAt(s, nx, ny) && !(nx === s.x && ny === s.y)) {
      foe.x = nx; foe.y = ny;
      return;
    }
  }
}

function enemyPhase(s) {
  for (const foe of regionOf(s).foes) {
    if (s.over || foe.hp <= 0) continue;
    if (foe.pinned > 0) { foe.pinned -= 1; continue; }
    if (foe.blind > 0) { foe.blind -= 1; continue; }
    const d = dist(foe, s);
    if (foe.fleeing) {
      foe.x += foe.x < s.x ? -1 : 1;
      if (foe.x <= 0 || foe.x >= W - 1) foe.hp = 0;
      continue;
    }
    if (foe.kind === "goat" && (foe.x === s.x || foe.y === s.y) && d <= 5 && d > 1) {
      const dx = Math.sign(s.x - foe.x), dy = Math.sign(s.y - foe.y);
      foe.x = s.x - dx; foe.y = s.y - dy;
      hurt(s, 2, "The goat charges home");
    } else if (foe.kind === "marmot" && d === 1) {
      if (s.supplies > 0) { s.supplies -= 1; say(s, `The marmot thief snatches a supply (${s.supplies} left) and bolts!`); }
      else say(s, "The marmot finds your pack empty and bolts.");
      foe.fleeing = true;
    } else if (foe.kind === "imp" && d <= 6 && d > 1 && s.turns % 2 === 0) {
      if (s.movedLastTurn) say(s, "The imp's rock smashes the tile you just left. Reading the tell works.");
      else hurt(s, 2, "The imp's rock lands exactly where it promised");
    } else if (d === 1) {
      let dmg = ENEMIES[foe.kind].dmg;
      if (foe.kind === "wolf" && foe.y === s.y) dmg += 1;
      if (dmg > 0) hurt(s, dmg, `The ${ENEMIES[foe.kind].name} hits`);
    } else if (d <= 9) {
      moveFoeToward(s, foe);
      if (foe.kind === "crow") moveFoeToward(s, foe);
    }
  }
}

function endTurn(s, screeBeat = false) {
  if (s.over) return;
  s.turns += 1;
  enemyPhase(s);
  if (screeBeat && !s.over) enemyPhase(s);
  const windy = s.region === 2 || s.storm;
  if (windy && s.turns % 3 === 0 && !s.gear.has("pitons")) {
    const push = s.storm ? 1 : -1;
    if (!SOLID.has(tileAt(regionOf(s), s.x + push, s.y))) {
      s.x += push;
      say(s, s.storm ? "Storm wind shoves you back uphill. Pitons would anchor you." : "Col wind shoves you west. Pitons would anchor you.");
    }
  }
  s.warded = false;
  for (const key of Object.keys(s.cooldowns)) if (s.cooldowns[key] > 0) s.cooldowns[key] -= 1;
}

export function act(s, action) {
  if (s.over) return s;
  s.movedLastTurn = false;
  const dirs = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  if (dirs[action]) {
    const [dx, dy] = dirs[action];
    const nx = s.x + dx, ny = s.y + dy;
    if (nx < 0) {
      if (s.region === 0) {
        if (s.questDone) {
          s.over = true;
          s.outcome = `HOME. Quest done, pass crossed twice, ${s.turns} turns, ${s.kills} foes driven off, HP ${s.hp}/${s.maxHp}. Seed ${s.seed} beaten.`;
          say(s, s.outcome);
        } else say(s, "The village gate: not without finishing the quest. The mountain called; answer it.");
        return s;
      }
      s.region -= 1; s.x = W - 2; s.y = Math.floor(H / 2);
      say(s, `Back into ${regionOf(s).name} (region ${s.region + 1}/9)${s.storm ? " — changed by the storm" : ""}.`);
      endTurn(s);
      return s;
    }
    if (nx >= W) {
      if (s.region === 8) { say(s, "Beyond the Summit is only sky."); return s; }
      s.region += 1; s.x = 1; s.y = Math.floor(H / 2);
      say(s, `${regionOf(s).name} (region ${s.region + 1}/9).`);
      endTurn(s);
      return s;
    }
    const foe = foeAt(s, nx, ny);
    if (foe) {
      let dmg = 3 + (s.gear.has("axe") ? 2 : 0);
      if (tileAt(regionOf(s), s.x, s.y) === "=" && s.gear.has("crampons")) dmg += 1;
      if (foe.kind === "yeti" && foe.bellRung) dmg += 2;
      damageFoe(s, foe, dmg, "You strike");
      endTurn(s);
      return s;
    }
    const before = `${s.x},${s.y}`;
    const clean = stepOnto(s, nx, ny, dx, dy);
    s.movedLastTurn = `${s.x},${s.y}` !== before;
    endTurn(s, clean === false && tileAt(regionOf(s), s.x, s.y) === ":");
    return s;
  }
  if (action === "wait") { say(s, "You hold still and let the tells play out."); endTurn(s); return s; }
  if (action === "eat") {
    if (s.supplies > 0 && s.hp < s.maxHp) {
      s.supplies -= 1; s.hp = Math.min(s.maxHp, s.hp + 6);
      say(s, `You eat on the move. HP ${s.hp}/${s.maxHp}, supplies ${s.supplies}.`);
    } else say(s, "Nothing to eat, or no need.");
    endTurn(s);
    return s;
  }
  if (action.startsWith("gear")) {
    useGear(s, Number(action.slice(4)));
    return s;
  }
  return s;
}

const VERB_GEAR = ["rope", "pitons", "lantern", "bell", "salt", "axe"];

function useGear(s, slot) {
  const id = VERB_GEAR[slot - 1];
  if (!id || !s.gear.has(id)) { say(s, `No ${id ?? "such"} gear in hand yet.`); return; }
  if (s.cooldowns[id] > 0) { say(s, `${GEAR[id].name} needs ${s.cooldowns[id]} more turns.`); return; }
  const foes = regionOf(s).foes.filter((f) => f.hp > 0);
  const nearest = foes.sort((a, b) => dist(a, s) - dist(b, s))[0];
  s.cooldowns[id] = 4;
  if (id === "rope" && nearest && dist(nearest, s) <= 4) {
    nearest.x += Math.sign(s.x - nearest.x) * 2;
    nearest.y += Math.sign(s.y - nearest.y) * 2;
    say(s, `Rope! You haul the ${ENEMIES[nearest.kind].name} two tiles toward the scree.`);
    if (tileAt(regionOf(s), nearest.x, nearest.y) === " ") damageFoe(s, nearest, 3, "It lands in the chasm");
  } else if (id === "pitons" && nearest && dist(nearest, s) <= 3) {
    nearest.pinned = 2;
    say(s, `Piton through its shadow: the ${ENEMIES[nearest.kind].name} is pinned for 2 turns.`);
  } else if (id === "lantern") {
    let n = 0;
    for (const foe of foes) if (dist(foe, s) <= 3) { foe.blind = 2; n += 1; }
    say(s, `Lantern flare: ${n} foe(s) blinded for 2 turns.`);
  } else if (id === "bell") {
    let n = 0;
    for (const foe of foes) {
      if (foe.kind === "yeti") { foe.bellRung = true; say(s, "The bell's voice: the Beast flinches, suddenly strikeable (+2)."); n += 1; }
      else if (["goat", "wolf", "marmot"].includes(foe.kind) && dist(foe, s) <= 5) { foe.fleeing = true; n += 1; }
    }
    say(s, `You ring the goat bell. ${n} creature(s) answer by leaving.`);
  } else if (id === "salt") {
    s.warded = true;
    say(s, "Salt circle at your boots: no harm will land next turn.");
  } else if (id === "axe" && nearest && dist(nearest, s) === 1) {
    const dx = Math.sign(nearest.x - s.x), dy = Math.sign(nearest.y - s.y);
    const bx = nearest.x + dx, by = nearest.y + dy;
    const behind = tileAt(regionOf(s), bx, by);
    if (behind === " " || behind === "=" || behind === "~") {
      nearest.x = bx; nearest.y = by;
      damageFoe(s, nearest, 3, `Axe-shove into ${behind === " " ? "the chasm" : behind === "=" ? "the ice" : "the stream"}`);
    } else if (!SOLID.has(behind)) {
      nearest.x = bx; nearest.y = by;
      say(s, `Axe-shove: the ${ENEMIES[nearest.kind].name} staggers back a tile.`);
    } else {
      damageFoe(s, nearest, 2, "Axe-shove into the rock face");
    }
  } else {
    say(s, `${GEAR[id].name}: no foe in reach for that verb.`);
    s.cooldowns[id] = 0;
    return;
  }
  endTurn(s);
}
