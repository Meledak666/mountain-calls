// enemies.js — ordinary foes with telegraphed intents: the choice is the game.
export const ENEMIES = {
  goat:   { glyph: "g", name: "ridge goat",   hp: 3, dmg: 2, style: "charge",
            tell: "lowers its horns — it will CHARGE in a straight line" },
  marmot: { glyph: "m", name: "marmot thief", hp: 2, dmg: 0, style: "steal",
            tell: "eyes your pack — it will STEAL a supply and flee" },
  crow:   { glyph: "v", name: "storm crow",   hp: 2, dmg: 1, style: "swoop",
            tell: "folds its wings — it will SWOOP diagonally" },
  wolf:   { glyph: "w", name: "pass wolf",    hp: 4, dmg: 2, style: "flank",
            tell: "circles low — it strikes harder from your side" },
  imp:    { glyph: "i", name: "stone imp",    hp: 3, dmg: 2, style: "throw",
            tell: "hefts a rock — the marked tile will be HIT" },
  yeti:   { glyph: "Y", name: "the Beast",    hp: 10, dmg: 3, style: "maul",
            tell: "the Beast rears up — bell, axe or distance, choose now" },
};

export function makeEnemy(kind, x, y, region) {
  const base = ENEMIES[kind];
  return { kind, x, y, region, hp: base.hp, maxHp: base.hp, pinned: 0, blind: 0, fleeing: false, intent: null };
}

export function intentText(enemy) {
  if (enemy.pinned > 0) return `${ENEMIES[enemy.kind].name} is pinned by a piton`;
  if (enemy.blind > 0) return `${ENEMIES[enemy.kind].name} is blinded by lantern light`;
  if (enemy.fleeing) return `${ENEMIES[enemy.kind].name} is fleeing`;
  return `${ENEMIES[enemy.kind].glyph} ${ENEMIES[enemy.kind].tell}`;
}
