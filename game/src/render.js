// render.js — ASCII map plus a panel that names seed, region, quest, clue, gear and tells.
import { regionOf, intentTiles } from "./engine.js";
import { GEAR, GATE_NEEDS, gearLine } from "./gear.js";
import { ENEMIES, intentText } from "./enemies.js";
import { W, H } from "./world.js";

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const TILE_CLASS = {
  "#": "c-wall", "^": "c-rock", "T": "c-tree", "=": "c-ice", "~": "c-water",
  ":": "c-scree", " ": "c-chasm", "<": "c-exit", ">": "c-exit", "G": "c-quest",
};

export function render(state, els) {
  const region = regionOf(state);
  const intents = intentTiles(state);
  const dark = region.index === 4 && !state.gear.has("lantern");
  let map = "";
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (dark && Math.abs(x - state.x) + Math.abs(y - state.y) > 4) { map += " "; continue; }
      if (x === state.x && y === state.y) { map += '<span class="c-player">@</span>'; continue; }
      const foe = region.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
      if (foe) { map += `<span class="c-enemy">${ENEMIES[foe.kind].glyph}</span>`; continue; }
      const item = region.items.find((i) => i.x === x && i.y === y);
      if (item) {
        const glyph = item.kind === "gear" ? GEAR[item.id].glyph
          : item.kind === "clue" ? "*" : item.kind === "supply" ? "%"
          : item.id === "relic" ? "&amp;" : "!";
        const cls = item.kind === "objective" ? "c-quest" : item.kind === "clue" ? "c-clue" : "c-gear";
        map += `<span class="${cls}">${glyph}</span>`;
        continue;
      }
      const tile = region.grid[y][x];
      const shown = tile === " " ? "░" : tile;
      if (intents.has(`${x},${y}`)) map += `<span class="c-intent">${esc(shown)}</span>`;
      else if (TILE_CLASS[tile]) map += `<span class="${TILE_CLASS[tile]}">${esc(shown)}</span>`;
      else map += esc(shown);
    }
    map += "\n";
  }
  els.map.innerHTML = map;
  document.body.classList.toggle("storm", state.storm);

  const gate = region.gate && region.grid.some((row) => row.includes("G"))
    ? `<div class="danger">Gate east (G): ${region.gate} — needs ${GEAR[GATE_NEEDS[region.gate]].name}</div>` : "";
  const tells = region.foes.filter((f) => f.hp > 0)
    .map((f) => `<div class="danger">${esc(intentText(f))} (HP ${f.hp})</div>`).join("");
  const verbs = ["rope", "pitons", "lantern", "bell", "salt", "axe"]
    .map((id, i) => state.gear.has(id) ? `[${i + 1}] ${id}${state.cooldowns[id] ? ` (${state.cooldowns[id]})` : ""}` : "")
    .filter(Boolean).join("  ");
  els.panel.innerHTML = `
    <h2>${esc(region.name)} — region ${state.region + 1}/9</h2>
    <div>Seed <b>${esc(state.seed)}</b> · Turn ${state.turns} · HP <b>${Math.max(0, state.hp)}/${state.maxHp}</b> · Supplies ${state.supplies}</div>
    <div class="quest">Quest: ${esc(state.world.quest.title)}${state.questDone ? " — DONE, get home west" : ""}</div>
    <div class="clue">True clue: "${esc(state.world.quest.clue)}."</div>
    <hr>
    <div class="gear">Gear: ${esc(gearLine(state.gear))}</div>
    ${verbs ? `<div class="gear">Verbs: ${esc(verbs)}</div>` : ""}
    ${gate}
    ${state.storm ? '<div class="danger">STORM: the pass has changed — wind pushes uphill, wolves hunt.</div>' : ""}
    ${tells || '<div class="dim">No foes in sight. The mountain is listening.</div>'}
    <hr>
    <div class="dim">@ you · g goat · m marmot · v crow · w wolf · i imp · Y Beast<br>
    = ice (slide) · : scree · ~ stream · ░ chasm · G gate · &gt; east · &lt; west<br>
    % supply · * clue · gear letters R P L C B S A</div>
    ${state.over ? `<div class="quest">RUN OVER: ${esc(state.outcome)}</div>` : ""}
    <div class="dim">Original ASCII art &amp; code, drawn for this game. No asset packs.</div>`;
  const last = state.log.slice(-3);
  els.log.innerHTML = last.map((line, i) =>
    `<div class="${i < last.length - 1 ? "old" : ""}">${esc(line)}</div>`).join("");
  els.keys.textContent = state.over
    ? `${state.outcome}  —  press R for a new seed`
    : "Move: arrows / WASD / HJKL (bump to strike) · . wait · F eat supply · 1-6 gear verbs · R new seed";
}
