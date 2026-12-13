// units.js — the ten classes of Bannerfall: five heroes, five enemy kinds.
// Each class has a distinct silhouette, weapon, range band and a combining ability.

export const CLASSES = {
  knight: {
    name: 'Knight', glyph: 'K', side: 'player', hp: 36, atk: 11, def: 6, move: 4,
    minRange: 1, maxRange: 1, speed: 5, crit: 8, hit: 92, weapon: 'sword',
    ability: 'Guard aura: allies beside him are 10% harder to hit.',
    color: '#3d7dc4', trim: '#d7e9ff',
  },
  archer: {
    name: 'Archer', glyph: 'A', side: 'player', hp: 23, atk: 10, def: 2, move: 4,
    minRange: 2, maxRange: 3, speed: 8, crit: 18, hit: 88, weapon: 'bow',
    ability: 'Deadeye: 18% crit. Range 2–3 — useless point-blank, deadly from a hill.',
    color: '#3f9e57', trim: '#d8ffd0',
  },
  mage: {
    name: 'Mage', glyph: 'M', side: 'player', hp: 21, atk: 13, def: 1, move: 4,
    minRange: 1, maxRange: 2, speed: 6, crit: 10, hit: 86, weapon: 'fireball',
    ability: 'Splash: fireball deals half damage to enemies beside the target.',
    color: '#8a4fc9', trim: '#ecd9ff',
  },
  cleric: {
    name: 'Cleric', glyph: 'C', side: 'player', hp: 25, atk: 7, def: 3, move: 4,
    minRange: 1, maxRange: 2, speed: 7, crit: 5, hit: 90, weapon: 'smite', heals: 14,
    ability: 'Mend: heal an ally for 14 at range 1–2 instead of attacking.',
    color: '#e8e3d0', trim: '#c9a44c',
  },
  lancer: {
    name: 'Lancer', glyph: 'L', side: 'player', hp: 29, atk: 10, def: 4, move: 6,
    minRange: 1, maxRange: 1, speed: 9, crit: 12, hit: 90, weapon: 'lance', charge: true,
    ability: 'Charge: +1 damage per tile moved this turn (3+ tiles to trigger), up to +5.',
    color: '#d9832e', trim: '#ffe3c2',
  },
  brute: {
    name: 'Brute', glyph: 'B', side: 'enemy', hp: 38, atk: 12, def: 5, move: 3,
    minRange: 1, maxRange: 1, speed: 3, crit: 8, hit: 88, weapon: 'axe',
    ability: 'Slow, huge, and hits like a falling gate.',
    color: '#a83226', trim: '#ffd0c2',
  },
  raider: {
    name: 'Raider', glyph: 'R', side: 'enemy', hp: 27, atk: 10, def: 3, move: 5,
    minRange: 1, maxRange: 1, speed: 8, crit: 12, hit: 90, weapon: 'sword', charge: true,
    ability: 'Fast charger — keep your Cleric out of his lane.',
    color: '#c44a2e', trim: '#ffe0c2',
  },
  skirmisher: {
    name: 'Skirmisher', glyph: 'S', side: 'enemy', hp: 22, atk: 9, def: 2, move: 4,
    minRange: 2, maxRange: 3, speed: 7, crit: 15, hit: 86, weapon: 'bow',
    ability: 'Enemy bowman. Forest cover is your friend.',
    color: '#7a3b2e', trim: '#f2c9a8',
  },
  hexer: {
    name: 'Hexer', glyph: 'H', side: 'enemy', hp: 20, atk: 12, def: 1, move: 4,
    minRange: 1, maxRange: 2, speed: 6, crit: 10, hit: 84, weapon: 'fireball',
    ability: 'Splash hexes punish a squad that clumps together.',
    color: '#5e2e6e', trim: '#e3c2ff',
  },
  warlord: {
    name: 'Warlord Vex', glyph: 'V', side: 'enemy', hp: 52, atk: 14, def: 7, move: 4,
    minRange: 1, maxRange: 1, speed: 6, crit: 15, hit: 92, weapon: 'axe', boss: true,
    ability: 'The banner itself. Bring everyone, and bring the Cleric.',
    color: '#6e1420', trim: '#ffd75e',
  },
};

let nextId = 1;
export function makeUnit(clsKey, x, y, carryHp) {
  const c = CLASSES[clsKey];
  const maxHp = c.hp;
  return {
    id: nextId++, cls: clsKey, name: c.name, glyph: c.glyph, side: c.side,
    x, y, px: x, py: y, // px/py are render positions in tile units (animated)
    hp: carryHp ? Math.min(maxHp, carryHp) : maxHp, maxHp,
    atk: c.atk, def: c.def, move: c.move, minRange: c.minRange, maxRange: c.maxRange,
    speed: c.speed, crit: c.crit, hit: c.hit, weapon: c.weapon,
    heals: c.heals || 0, charge: !!c.charge, boss: !!c.boss,
    ability: c.ability, color: c.color, trim: c.trim,
    moved: false, acted: false, movedTiles: 0, alive: true, flash: 0, lungeX: 0, lungeY: 0,
  };
}
export function resetUnitIds() { nextId = 1; }
export function isRanged(unit) { return unit.maxRange > 1; }
