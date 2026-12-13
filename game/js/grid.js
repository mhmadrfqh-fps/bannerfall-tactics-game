// grid.js — movement ranges, pathfinding and attack-range geometry.
// Dijkstra over terrain costs; enemies block passage, allies can be passed through.

import { COLS, ROWS, terrainAt } from './maps.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function unitAt(units, x, y) {
  return units.find(u => u.alive && u.x === x && u.y === y) || null;
}

// Every tile `unit` can end its move on, with cost and the path to get there.
export function moveRange(level, units, unit) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = terrainAt(level, nx, ny);
      if (!terr.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass through enemies
      const cost = cur.cost + terr.moveCost;
      if (cost > unit.move) continue;
      if (cost < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), cost);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  const tiles = new Map();
  for (const [k, cost] of dist) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant !== unit) continue; // can pass allies, not stop on them
    const path = [];
    let at = k;
    while (at) { const [px, py] = at.split(',').map(Number); path.unshift({ x: px, y: py }); at = prev.get(at); }
    tiles.set(k, { x, y, cost, path });
  }
  return tiles;
}

// Effective max range from a tile: hills extend ranged weapons by one.
export function effectiveMaxRange(level, unit, x, y) {
  const bonus = unit.maxRange > 1 ? terrainAt(level, x, y).rangeBonus : 0;
  return unit.maxRange + bonus;
}
export function inWeaponRange(level, unit, fromX, fromY, target) {
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= unit.minRange && d <= effectiveMaxRange(level, unit, fromX, fromY);
}

// All tiles a unit could strike from where it stands (for the orange overlay).
export function attackTiles(level, unit) {
  const tiles = [];
  const maxR = effectiveMaxRange(level, unit, unit.x, unit.y);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(unit.x, unit.y, x, y);
    if (d >= unit.minRange && d <= maxR) tiles.push({ x, y });
  }
  return tiles;
}

// Threat map: every tile any living enemy could attack next phase (move + range).
// Used by the AI to avoid suicide tiles and shown when hovering an enemy.
export function threatTiles(level, units, side, onlyUnit = null) {
  const threatened = new Set();
  for (const u of units) {
    if (!u.alive || u.side !== side) continue;
    if (onlyUnit && u !== onlyUnit) continue;
    for (const spot of moveRange(level, units, u).values()) {
      const maxR = effectiveMaxRange(level, u, spot.x, spot.y);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const d = manhattan(spot.x, spot.y, x, y);
        if (d >= u.minRange && d <= maxR) threatened.add(key(x, y));
      }
    }
  }
  return threatened;
}
