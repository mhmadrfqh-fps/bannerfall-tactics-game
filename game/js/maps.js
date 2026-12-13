// maps.js — terrain definitions and the three campaign battlefields.
// Terrain is the plan: forest cover, hill power, rivers that funnel you to a bridge.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;

export const TERRAIN = {
  '.': { name: 'Plains', moveCost: 1, defBonus: 0, atkBonus: 0, rangeBonus: 0, cover: 0, passable: true,
         blurb: 'Open ground. No bonus, no cover — archers love it, knights endure it.' },
  'F': { name: 'Forest', moveCost: 2, defBonus: 2, atkBonus: 0, rangeBonus: 0, cover: 20, passable: true,
         blurb: 'Forest: +2 DEF and attackers suffer −20% hit. Costs 2 move to enter.' },
  'H': { name: 'Hill', moveCost: 2, defBonus: 1, atkBonus: 2, rangeBonus: 1, cover: 0, passable: true,
         blurb: 'Hill: +2 ATK, +1 DEF, and ranged units gain +1 max range. Costs 2 move.' },
  'W': { name: 'River', moveCost: 99, defBonus: 0, atkBonus: 0, rangeBonus: 0, cover: 0, passable: false,
         blurb: 'River: impassable. Find the bridge — or shoot across it.' },
  'B': { name: 'Bridge', moveCost: 1, defBonus: 0, atkBonus: 0, rangeBonus: 0, cover: 0, passable: true,
         blurb: 'Bridge: the only crossing. A chokepoint one Knight can hold.' },
  'R': { name: 'Old Road', moveCost: 1, defBonus: 0, atkBonus: 0, rangeBonus: 0, cover: 0, passable: true,
         blurb: 'Old road: fast, open, and watched by every archer on the field.' },
};

// Each level: terrain rows, your squad deployment, the enemy banner, and its story beat.
export const LEVELS = [
  {
    name: 'The Sunken Ford',
    objective: 'Defeat every enemy banner across the river.',
    intro: 'Raiders hold the far bank. Cross the bridge, use the forest, and break their banner.',
    rows: [
      '....FW..F...',
      '.FF.W...H.F.',
      '.F..W..FF...',
      '....W....H..',
      'RRRRBRRRRR..',
      '....W...F...',
      '.H..W..FF.F.',
      '..F.W....H..',
      '....W..F....',
    ],
    player: [
      { cls: 'knight', x: 2, y: 4 }, { cls: 'archer', x: 1, y: 6 },
      { cls: 'mage', x: 1, y: 3 }, { cls: 'cleric', x: 0, y: 4 },
      { cls: 'lancer', x: 2, y: 6 },
    ],
    enemy: [
      { cls: 'raider', x: 7, y: 4 }, { cls: 'brute', x: 8, y: 3 },
      { cls: 'skirmisher', x: 9, y: 6 }, { cls: 'raider', x: 8, y: 5 },
      { cls: 'hexer', x: 10, y: 4 },
    ],
  },
  {
    name: 'Thornwood Ambush',
    objective: 'Survive the ambush — defeat the Thornwood banner.',
    intro: 'The forest itself is armed. Cover cuts both ways: flush them out with splash and charge.',
    rows: [
      'FF..F..H.FF.',
      'F.F...FF..F.',
      '..FF.H..FF..',
      '.F..FFF...H.',
      'R.RR...RR.RR',
      '.H..FFF..F..',
      '..FF...H.FF.',
      'F..F.FF...F.',
      '.FF..H..FF..',
    ],
    player: [
      { cls: 'knight', x: 1, y: 4 }, { cls: 'archer', x: 0, y: 6 },
      { cls: 'mage', x: 0, y: 3 }, { cls: 'cleric', x: 1, y: 5 },
      { cls: 'lancer', x: 2, y: 4 },
    ],
    enemy: [
      { cls: 'raider', x: 6, y: 2 }, { cls: 'skirmisher', x: 8, y: 1 },
      { cls: 'brute', x: 7, y: 4 }, { cls: 'hexer', x: 9, y: 5 },
      { cls: 'raider', x: 6, y: 6 }, { cls: 'skirmisher', x: 10, y: 3 },
    ],
  },
  {
    name: 'Bannerfall Keep',
    objective: 'Slay Warlord Vex and every guard of the keep.',
    intro: 'Vex waits on the hill behind his guard. Soften the line, heal through the volleys, then charge.',
    rows: [
      '..F....HHH..',
      '.F..W..H.HF.',
      '....W...HH..',
      '.H..W.F.....',
      'RRRRBRRR.F..',
      '....W....F..',
      '.F..W..H....',
      '..H.W...F.F.',
      '....W.......',
    ],
    player: [
      { cls: 'knight', x: 2, y: 4 }, { cls: 'archer', x: 1, y: 7 },
      { cls: 'mage', x: 1, y: 2 }, { cls: 'cleric', x: 0, y: 4 },
      { cls: 'lancer', x: 3, y: 5 },
    ],
    enemy: [
      { cls: 'brute', x: 7, y: 3 }, { cls: 'brute', x: 7, y: 5 },
      { cls: 'skirmisher', x: 9, y: 2 }, { cls: 'hexer', x: 9, y: 6 },
      { cls: 'raider', x: 8, y: 4 }, { cls: 'warlord', x: 10, y: 4 },
      { cls: 'skirmisher', x: 10, y: 7 },
    ],
  },
];

export function terrainAt(level, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN.W;
  return TERRAIN[level.rows[y][x]] || TERRAIN['.'];
}
export function terrainChar(level, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return 'W';
  return level.rows[y][x];
}
