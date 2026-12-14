// gear.js — gear is verbs: each piece opens a gate and changes a fight.
export const GEAR = {
  rope:    { glyph: "R", name: "Climbing rope",  verb: "cross chasms; [1] pull a foe 2 tiles toward you" },
  pitons:  { glyph: "P", name: "Iron pitons",    verb: "anchor on the Wind Col; [2] pin a foe in place" },
  lantern: { glyph: "L", name: "Storm lantern",  verb: "enter the dark hollow; [3] blind foes around you" },
  crampons:{ glyph: "C", name: "Crampons",       verb: "walk ice without sliding; kick for +1 damage" },
  bell:    { glyph: "B", name: "Goat bell",      verb: "face the beast; [4] ring: beasts and goats flee" },
  salt:    { glyph: "S", name: "Salt pouch",     verb: "break a curse ward; [5] ward: no harm next turn" },
  axe:     { glyph: "A", name: "Ice axe",        verb: "+2 damage; [6] shove a foe into what is behind it" },
};

export const GATE_NEEDS = {
  chasm: "rope",
  wind: "pitons",
  dark: "lantern",
  icewall: "crampons",
  ward: "salt",
  beastgate: "bell",
};

export function gearLine(owned) {
  const names = Object.keys(GEAR).filter((id) => owned.has(id)).map((id) => GEAR[id].name);
  return names.length ? names.join(" · ") : "bare hands and stubbornness";
}
