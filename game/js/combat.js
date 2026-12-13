// combat.js — damage preview maths and attack resolution.
// The preview the player reads is computed by the exact code that resolves the blow,
// so the numbers on screen are the numbers in the fight. Misses always explain themselves.

import { terrainAt } from './maps.js';
import { manhattan, inWeaponRange } from './grid.js';

// Small seeded RNG so demo scenes and tests are reproducible; live play reseeds.
let seed = 123456789;
export function seedRng(n) { seed = n >>> 0 || 1; }
export function rng() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0;
  return seed / 4294967296;
}

function guardAura(units, defender) {
  // A friendly Knight beside the defender makes attackers 10% less accurate.
  return units.some(u => u.alive && u !== defender && u.side === defender.side &&
    u.cls === 'knight' && manhattan(u.x, u.y, defender.x, defender.y) === 1);
}

// Full forecast for attacker striking defender from (fromX, fromY).
export function previewAttack(level, units, attacker, defender, fromX = attacker.x, fromY = attacker.y, movedTiles = attacker.movedTiles) {
  const atkTerr = terrainAt(level, fromX, fromY);
  const defTerr = terrainAt(level, defender.x, defender.y);
  const chargeBonus = attacker.charge && movedTiles >= 3 ? Math.min(5, movedTiles) : 0;
  const rawDamage = attacker.atk + atkTerr.atkBonus + chargeBonus - defender.def - defTerr.defBonus;
  const damage = Math.max(1, rawDamage);
  const coverPenalty = defTerr.cover;
  const auraPenalty = guardAura(units, defender) ? 10 : 0;
  const hitChance = Math.max(30, Math.min(100, attacker.hit - coverPenalty - auraPenalty));
  const critChance = attacker.crit;
  const critDamage = Math.round(damage * 1.6);
  const splash = attacker.weapon === 'fireball'
    ? units.filter(u => u.alive && u.side !== attacker.side && u !== defender &&
        manhattan(u.x, u.y, defender.x, defender.y) === 1)
    : [];
  // Counterattack: defender survives the expected hit and attacker is in its range band.
  let counter = null;
  if (damage < defender.hp && inWeaponRange(level, defender, defender.x, defender.y, { x: fromX, y: fromY })) {
    const cTerr = terrainAt(level, defender.x, defender.y);
    const aTerr = terrainAt(level, fromX, fromY);
    const cDamage = Math.max(1, Math.round((defender.atk + cTerr.atkBonus - attacker.def - aTerr.defBonus) / 2));
    const cHit = Math.max(30, Math.min(100, defender.hit - aTerr.cover - (guardAura(units, attacker) ? 10 : 0)));
    counter = { damage: cDamage, hitChance: cHit };
  }
  const reasons = [];
  if (atkTerr.atkBonus) reasons.push(`hill +${atkTerr.atkBonus} ATK`);
  if (chargeBonus) reasons.push(`charge +${chargeBonus}`);
  if (defTerr.defBonus) reasons.push(`${defTerr.name.toLowerCase()} +${defTerr.defBonus} DEF`);
  if (coverPenalty) reasons.push(`forest cover −${coverPenalty}% hit`);
  if (auraPenalty) reasons.push('Knight guard −10% hit');
  return {
    damage, critDamage, hitChance, critChance, chargeBonus, counter, splash,
    splashDamage: Math.max(1, Math.floor(damage / 2)),
    lethal: damage >= defender.hp, reasons,
  };
}

// Roll one strike. Returns an event describing exactly what happened and why.
export function resolveStrike(level, units, attacker, defender, opts = {}) {
  const p = previewAttack(level, units, attacker, defender,
    opts.fromX ?? attacker.x, opts.fromY ?? attacker.y, opts.movedTiles ?? attacker.movedTiles);
  const roll = Math.floor(rng() * 100);
  if (roll >= p.hitChance) {
    const why = p.reasons.find(r => r.includes('hit')) || 'the blow went wide';
    return { kind: 'miss', attacker, defender, damage: 0, preview: p,
             text: `${attacker.name} missed ${defender.name} — ${why} (${p.hitChance}% to hit).` };
  }
  const crit = rng() * 100 < p.critChance;
  const damage = crit ? p.critDamage : p.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  if (defender.hp === 0) defender.alive = false;
  const splashHits = [];
  for (const bystander of p.splash) {
    bystander.hp = Math.max(0, bystander.hp - p.splashDamage);
    if (bystander.hp === 0) bystander.alive = false;
    splashHits.push({ unit: bystander, damage: p.splashDamage });
  }
  return {
    kind: crit ? 'crit' : 'hit', attacker, defender, damage, preview: p, splashHits,
    text: crit
      ? `CRITICAL! ${attacker.name} hits ${defender.name} for ${damage}.`
      : `${attacker.name} hits ${defender.name} for ${damage}.`,
  };
}

// The defender's half-strength answer, if it lived and can reach.
export function resolveCounter(level, units, defender, attacker) {
  const p = previewAttack(level, units, attacker, defender);
  if (!defender.alive || !p.counter) return null;
  const roll = Math.floor(rng() * 100);
  if (roll >= p.counter.hitChance) {
    return { kind: 'miss', attacker: defender, defender: attacker, damage: 0,
             text: `${defender.name}'s counterattack missed ${attacker.name}.` };
  }
  attacker.hp = Math.max(0, attacker.hp - p.counter.damage);
  if (attacker.hp === 0) attacker.alive = false;
  return { kind: 'counter', attacker: defender, defender: attacker, damage: p.counter.damage,
           text: `${defender.name} counterattacks ${attacker.name} for ${p.counter.damage}.` };
}

export function healAmount(cleric, ally) {
  return Math.min(cleric.heals, ally.maxHp - ally.hp);
}
