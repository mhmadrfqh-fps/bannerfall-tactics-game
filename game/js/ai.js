// ai.js — the enemy banner's brain.
// Each enemy scores every (move, target) pair it can reach: expected damage,
// kill bonuses, focus on wounded and fragile heroes, terrain safety, and a
// penalty for ending its move inside the whole squad's threat range.

import { moveRange, inWeaponRange, threatTiles, key, manhattan } from './grid.js';
import { previewAttack } from './combat.js';
import { terrainAt } from './maps.js';

export function planEnemyAction(level, units, enemy) {
  const heroes = units.filter(u => u.alive && u.side === 'player');
  if (!heroes.length) return { type: 'wait' };
  const danger = threatTiles(level, units, 'player');
  const spots = [...moveRange(level, units, enemy).values()];
  let best = null;

  for (const spot of spots) {
    const terr = terrainAt(level, spot.x, spot.y);
    const movedTiles = spot.path.length - 1;
    for (const hero of heroes) {
      if (!inWeaponRange(level, enemy, spot.x, spot.y, hero)) continue;
      const p = previewAttack(level, units, enemy, hero, spot.x, spot.y, movedTiles);
      const expected = (p.damage * p.hitChance) / 100;
      let score = expected * 3;
      if (p.lethal) score += 60;                                  // finish them
      if (hero.hp <= hero.maxHp * 0.4) score += 14;               // focus the wounded
      if (hero.cls === 'cleric') score += 12;                     // kill the healer
      if (hero.cls === 'mage' || hero.cls === 'archer') score += 7;
      score += p.splash.length * 9;                               // hexers love a clump
      score += terr.defBonus * 3 + terr.cover * 0.15;             // stand somewhere safe
      if (danger.has(key(spot.x, spot.y))) score -= 10;           // ...but not in the open
      if (p.counter) score -= (p.counter.damage * p.counter.hitChance) / 100 * 1.6;
      score -= spot.cost * 0.4;                                   // prefer short, sure moves
      if (!best || score > best.score) {
        best = { type: 'attack', score, spot, target: hero, movedTiles };
      }
    }
  }
  if (best && best.score > -20) return best;

  // Nobody in reach: advance toward the nearest hero, favouring cover on the way.
  let advance = null;
  for (const spot of spots) {
    const nearest = Math.min(...heroes.map(h => manhattan(spot.x, spot.y, h.x, h.y)));
    const terr = terrainAt(level, spot.x, spot.y);
    let score = -nearest * 4 + terr.defBonus * 2 + terr.cover * 0.1;
    if (danger.has(key(spot.x, spot.y))) score -= 6;
    if (!advance || score > advance.score) advance = { type: 'move', score, spot, movedTiles: spot.path.length - 1 };
  }
  return advance && (advance.spot.x !== enemy.x || advance.spot.y !== enemy.y)
    ? advance : { type: 'wait' };
}

// Enemies act fastest-first, matching the turn-order strip the player reads.
export function enemyActivationOrder(units) {
  return units.filter(u => u.alive && u.side === 'enemy')
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
}
export function fullTurnOrder(units) {
  return [...units].sort((a, b) => b.speed - a.speed || a.id - b.id);
}
