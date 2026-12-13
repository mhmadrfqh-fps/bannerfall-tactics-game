// main.js — Bannerfall Tactics game state, input, turn flow and HUD.
// Player phase: each hero moves once and acts once. Enemy phase: the AI banner
// answers unit by unit. Every blow is previewed, animated, and explained.

import { LEVELS, COLS, ROWS, TILE, terrainAt } from './maps.js';
import { makeUnit, resetUnitIds } from './units.js';
import { moveRange, attackTiles, inWeaponRange, unitAt, threatTiles, key } from './grid.js';
import { previewAttack, resolveStrike, resolveCounter, healAmount, seedRng } from './combat.js';
import { planEnemyAction, enemyActivationOrder, fullTurnOrder } from './ai.js';
import { drawBoard } from './render.js';
import { sfx, weaponSfx, setSoundEnabled, soundEnabled } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const params = new URLSearchParams(location.search);
const demoScene = params.get('scene');
seedRng(demoScene ? 20261214 : (Date.now() % 2147483647));

const state = {
  levelIndex: 0, level: null, units: [], turn: 1, score: 0,
  phase: 'player', selected: null, hover: null, cursor: { x: 2, y: 4 },
  moveTiles: null, busy: false, over: false, frozen: !!demoScene,
  floaters: [], projectiles: [], carryHp: {}, kills: 0, losses: 0,
  preMove: null, log: '',
};

// ---------------------------------------------------------------- level setup
function startLevel(index, keepScore) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.turn = 1;
  state.phase = 'player';
  state.over = false;
  state.busy = false;
  state.selected = null;
  state.moveTiles = null;
  state.floaters = [];
  state.projectiles = [];
  if (!keepScore) { state.score = 0; state.kills = 0; state.losses = 0; state.carryHp = {}; }
  resetUnitIds();
  state.units = [
    ...state.level.player.map(p => makeUnit(p.cls, p.x, p.y, state.carryHp[p.cls])),
    ...state.level.enemy.map(p => makeUnit(p.cls, p.x, p.y)),
  ];
  $('overlay').hidden = true;
  setLog(`${state.level.intro} Select a blue hero — blue tiles are move range, orange tiles attack range.`);
  refreshHud();
}

function heroes() { return state.units.filter(u => u.alive && u.side === 'player'); }
function enemies() { return state.units.filter(u => u.alive && u.side === 'enemy'); }
function setLog(text) { state.log = text; $('log-line').textContent = text; }

// ------------------------------------------------------------------ selection
function select(unit) {
  state.selected = unit;
  state.preMove = null;
  state.moveTiles = unit && !unit.moved ? moveRange(state.level, state.units, unit) : null;
  if (unit) { state.cursor = { x: unit.x, y: unit.y }; sfx.select(); }
  refreshHud();
}
function targetableEnemies(unit) {
  if (!unit || unit.acted) return [];
  return enemies().filter(e => inWeaponRange(state.level, unit, unit.x, unit.y, e));
}
function healableAllies(unit) {
  if (!unit || !unit.heals || unit.acted) return [];
  return heroes().filter(a => a !== unit && a.hp < a.maxHp &&
    inWeaponRange(state.level, unit, unit.x, unit.y, a));
}
function nextReadyHero(after) {
  const ready = heroes().filter(u => !u.acted);
  if (!ready.length) return null;
  const idx = after ? ready.findIndex(u => u.id > after.id) : 0;
  return ready[idx === -1 ? 0 : idx];
}

// ----------------------------------------------------------------- animations
function addFloater(unit, text, color, size = 25) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, size, life: 1.6 });
}
async function animateMove(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps);
      await sleep(16);
    }
    sfx.step();
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
  unit.movedTiles = path.length - 1;
}
async function animateStrike(attacker, defender, event) {
  weaponSfx(attacker.weapon)();
  if (attacker.maxRange > 1) {
    const proj = {
      kind: attacker.weapon === 'bow' ? 'arrow' : attacker.cls === 'hexer' ? 'hex' : 'fire',
      x: attacker.x, y: attacker.y, t: 0,
      dx: Math.sign(defender.x - attacker.x), dy: Math.sign(defender.y - attacker.y),
    };
    state.projectiles.push(proj);
    for (let s = 1; s <= 12; s++) {
      proj.t = s / 12;
      proj.x = attacker.x + (defender.x - attacker.x) * proj.t;
      proj.y = attacker.y + (defender.y - attacker.y) * proj.t;
      await sleep(18);
    }
    state.projectiles = state.projectiles.filter(p => p !== proj);
  } else {
    const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
    for (let s = 0; s <= 5; s++) { attacker.lungeX = dx * s * 4.4; attacker.lungeY = dy * s * 4.4; await sleep(16); }
    for (let s = 5; s >= 0; s--) { attacker.lungeX = dx * s * 4.4; attacker.lungeY = dy * s * 4.4; await sleep(16); }
    attacker.lungeX = 0; attacker.lungeY = 0;
  }
  if (event.kind === 'miss') {
    sfx.miss();
    const cover = event.preview && event.preview.reasons.some(r => r.includes('cover'));
    addFloater(defender, cover ? 'MISS — forest cover!' : 'MISS!', '#cfd8dc', 21);
  } else {
    defender.flash = 1;
    if (event.kind === 'crit') { sfx.crit(); addFloater(defender, `CRIT −${event.damage}!`, '#ffd75e', 30); }
    else addFloater(defender, `−${event.damage}`, defender.side === 'enemy' ? '#ffb59f' : '#ff8a7a', 26);
    for (const hit of event.splashHits || []) {
      hit.unit.flash = 0.8;
      addFloater(hit.unit, `splash −${hit.damage}`, '#ffb36b', 19);
    }
    if (!defender.alive) { sfx.death(); addFloater(defender, 'KO!', '#ffffff', 30); }
  }
  setLog(event.text);
  refreshHud();
  await sleep(430);
}

// -------------------------------------------------------------------- actions
async function doAttack(attacker, defender) {
  state.busy = true;
  const event = resolveStrike(state.level, state.units, attacker, defender);
  await animateStrike(attacker, defender, event);
  if (attacker.side === 'player' && event.damage) state.score += event.damage * 2;
  if (!defender.alive && defender.side === 'enemy') {
    state.kills++; state.score += defender.boss ? 300 : 100;
  }
  if (!defender.alive && defender.side === 'player') state.losses++;
  if (defender.alive && attacker.alive) {
    const counter = resolveCounter(state.level, state.units, defender, attacker);
    if (counter) {
      await animateStrike(defender, attacker, { ...counter, preview: null, splashHits: [] });
      if (!attacker.alive && attacker.side === 'player') state.losses++;
      if (!attacker.alive && attacker.side === 'enemy') { state.kills++; state.score += 100; }
    }
  }
  attacker.acted = true;
  attacker.moved = true;
  state.busy = false;
  refreshHud();
  return checkEnd();
}

async function doHeal(cleric, ally) {
  state.busy = true;
  const amount = healAmount(cleric, ally);
  ally.hp += amount;
  sfx.heal();
  const proj = { kind: 'heal', x: cleric.x, y: cleric.y, t: 0, dx: 0, dy: 0 };
  state.projectiles.push(proj);
  for (let s = 1; s <= 10; s++) {
    proj.t = s / 10;
    proj.x = cleric.x + (ally.x - cleric.x) * proj.t;
    proj.y = cleric.y + (ally.y - cleric.y) * proj.t;
    await sleep(20);
  }
  state.projectiles = state.projectiles.filter(p => p !== proj);
  addFloater(ally, `+${amount} HP`, '#7dff9a', 26);
  setLog(`${cleric.name} mends ${ally.name} for ${amount} HP. The banner holds.`);
  cleric.acted = true; cleric.moved = true;
  state.score += amount;
  state.busy = false;
  refreshHud();
  await sleep(350);
}

function finishHero(unit) {
  unit.acted = true; unit.moved = true;
  const next = nextReadyHero(unit);
  if (next) { select(next); setLog(`${unit.name} waits. ${next.name} is ready — Tab cycles heroes, E ends the turn.`); }
  else { select(null); setLog('Every hero has acted. Press E or End turn and face the enemy phase.'); }
  refreshHud();
}

async function endTurn() {
  if (state.busy || state.over || state.phase !== 'player') return;
  state.phase = 'enemy';
  select(null);
  sfx.turnEnemy();
  setLog('ENEMY PHASE — the red banner moves. Watch who they focus, and why.');
  refreshHud();
  await sleep(650);
  for (const enemy of enemyActivationOrder(state.units)) {
    if (state.over) return;
    if (!enemy.alive) continue;
    state.cursor = { x: enemy.x, y: enemy.y };
    const plan = planEnemyAction(state.level, state.units, enemy);
    if (plan.spot && (plan.spot.x !== enemy.x || plan.spot.y !== enemy.y)) {
      state.busy = true;
      await animateMove(enemy, plan.spot.path);
      state.busy = false;
    }
    if (plan.type === 'attack' && plan.target.alive) {
      await doAttack(enemy, plan.target);
      if (state.over) return;
    } else {
      setLog(plan.type === 'move'
        ? `${enemy.name} advances through the ${terrainAt(state.level, enemy.x, enemy.y).name.toLowerCase()}.`
        : `${enemy.name} holds position.`);
      refreshHud();
      await sleep(320);
    }
  }
  state.turn++;
  state.phase = 'player';
  for (const u of state.units) { u.moved = false; u.acted = false; u.movedTiles = 0; }
  sfx.turnPlayer();
  const first = nextReadyHero(null);
  if (first) select(first);
  setLog(`Turn ${state.turn}. Your move, commander — ${heroes().length} heroes against ${enemies().length} enemies.`);
  refreshHud();
}

// ------------------------------------------------------------------ win / lose
function checkEnd() {
  if (enemies().length === 0) {
    state.over = true;
    const speedBonus = Math.max(0, 300 - state.turn * 25);
    const survivorBonus = heroes().length * 50;
    state.score += 500 + speedBonus + survivorBonus;
    for (const h of heroes()) state.carryHp[h.cls] = Math.min(h.maxHp, h.hp + Math.ceil(h.maxHp / 2));
    sfx.victory();
    const last = state.levelIndex === LEVELS.length - 1;
    showOverlay(
      last ? '🏆 CAMPAIGN WON!' : '⚑ VICTORY!',
      last
        ? 'Warlord Vex has fallen and the banner flies over the keep. Bannerfall is yours, commander.'
        : `${state.level.name} is yours. Your heroes rest and recover half their wounds before the next battle.`,
      [['Score', state.score], ['Turns', state.turn], ['Heroes standing', `${heroes().length}/5`], ['KOs', state.kills]],
      last ? 'Play the campaign again' : `Next: ${LEVELS[state.levelIndex + 1].name} ▶`,
      () => last ? startLevel(0, false) : startLevel(state.levelIndex + 1, true),
    );
    return true;
  }
  if (heroes().length === 0) {
    state.over = true;
    sfx.defeat();
    showOverlay('☠ DEFEAT',
      `The banner falls at ${state.level.name}. Reconsider the terrain: forest cover, hill range, and never let the Cleric stand alone.`,
      [['Score', state.score], ['Turns', state.turn], ['Enemy KOs', state.kills]],
      'Retry this battle',
      () => startLevel(state.levelIndex, true));
    return true;
  }
  return false;
}
let overlayAction = null;
function showOverlay(title, text, stats, buttonText, action) {
  $('overlay-title').textContent = title;
  $('overlay-text').textContent = text;
  $('overlay-stats').innerHTML = stats.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
  $('overlay-button').textContent = buttonText;
  overlayAction = action;
  $('overlay').hidden = false;
  refreshHud();
}

// ------------------------------------------------------------------------ HUD
function unitCardHtml(u) {
  const terr = terrainAt(state.level, u.x, u.y);
  const frac = u.hp / u.maxHp;
  const status = u.side === 'player'
    ? (u.acted ? ' · acted' : u.moved ? ' · moved, can still act' : ' · ready') : '';
  return `<div class="vs-row"><span>${u.side === 'player' ? '🔵' : '🔴'} ${u.name}</span><span>${u.hp}/${u.maxHp} HP</span></div>
    <div class="hpbar ${frac <= 0.28 ? 'crit' : frac <= 0.5 ? 'low' : ''}"><i style="width:${frac * 100}%"></i></div>
    <div class="stat-grid">
      <div><b>${u.atk}</b><span>Attack</span></div>
      <div><b>${u.def}</b><span>Defence</span></div>
      <div><b>${u.move}</b><span>Move</span></div>
      <div><b>${u.minRange}–${u.maxRange}</b><span>Range</span></div>
    </div>
    <div>Standing on <b>${terr.name}</b>${status}. Crit ${u.crit}% · Hit ${u.hit}% · Speed ${u.speed}</div>
    <div class="ability-line">${u.ability}</div>`;
}

function refreshHud() {
  const banner = $('phase-banner');
  banner.textContent = state.over ? 'BATTLE OVER' : state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
  banner.className = state.phase === 'enemy' ? 'enemy' : '';
  banner.id = 'phase-banner';
  $('turn-line').textContent = `Turn ${state.turn} · Score ${state.score} · Level ${state.levelIndex + 1}/3`;
  $('level-line').textContent = `Level ${state.levelIndex + 1} · ${state.level.name}`;
  $('objective-text').textContent = state.level.objective;
  $('army-counts').innerHTML =
    `<span class="blue">🔵 Heroes ${heroes().length}</span> vs <span class="red">🔴 Enemies ${enemies().length}</span>`;
  $('btn-end').disabled = state.phase !== 'player' || state.busy || state.over;

  // turn order strip, fastest first, spent units dimmed
  $('turn-order').innerHTML = fullTurnOrder(state.units).map(u => {
    const cls = ['chip', u.side,
      state.selected === u ? 'active' : '',
      !u.alive ? 'dead' : (u.side === 'player' && u.acted && state.phase === 'player') ? 'done' : '',
    ].join(' ');
    return `<span class="${cls}"><span class="dot">${u.glyph}</span>${u.name} ${u.alive ? u.hp + 'hp' : 'KO'}</span>`;
  }).join('');

  // unit panel: selected hero wins, else whoever is hovered, else terrain
  const focus = state.selected || (state.hover && unitAt(state.units, state.hover.x, state.hover.y));
  if (focus) {
    $('unit-title').textContent = focus.side === 'player' ? 'Your hero' : 'Enemy';
    let html = unitCardHtml(focus);
    if (state.selected === focus && state.phase === 'player' && !focus.acted) {
      const targets = targetableEnemies(focus).length;
      const heals = healableAllies(focus).length;
      html += `<div style="margin-top:7px">` +
        (targets ? `⚔ ${targets} ${targets === 1 ? 'enemy' : 'enemies'} in range — hover for preview, click to strike. ` : '') +
        (heals ? `✚ ${heals} ally can be healed — click them. ` : '') +
        `<button id="btn-wait" type="button">Wait (finish ${focus.name})</button></div>`;
    }
    $('unit-body').innerHTML = html;
    const wait = $('btn-wait');
    if (wait) wait.addEventListener('click', () => { if (!state.busy) finishHero(focus); });
  } else if (state.hover) {
    const terr = terrainAt(state.level, state.hover.x, state.hover.y);
    $('unit-title').textContent = terr.name;
    $('unit-body').textContent = terr.blurb;
  }

  refreshPreview();
}

function refreshPreview() {
  const sel = state.selected;
  const hovered = state.hover && unitAt(state.units, state.hover.x, state.hover.y);
  const body = $('preview-body');
  if (sel && hovered && hovered.side === 'enemy' && state.phase === 'player') {
    if (!inWeaponRange(state.level, sel, sel.x, sel.y, hovered)) {
      body.innerHTML = `<div class="vs-row"><span>${sel.name}</span><span class="arrow">⚔</span><span>${hovered.name}</span></div>
        <p class="preview-note">Out of range (${sel.minRange}–${sel.maxRange}). Move into the orange band first — blue tiles show where ${sel.name} can go.</p>`;
      return;
    }
    const p = previewAttack(state.level, state.units, sel, hovered);
    body.innerHTML = `
      <div class="vs-row"><span>🔵 ${sel.name}</span><span class="arrow">⚔ strikes</span><span>🔴 ${hovered.name} ${hovered.hp}hp</span></div>
      <div class="preview-nums">
        <div><b>${p.damage}${p.lethal ? ' ☠' : ''}</b><span>Damage${p.lethal ? ' — lethal!' : ''}</span></div>
        <div><b>${p.hitChance}%</b><span>Hit chance</span></div>
        <div><b>${p.critChance}%</b><span>Crit → ${p.critDamage}</span></div>
      </div>
      ${p.reasons.length ? `<div>Modifiers: ${p.reasons.join(' · ')}</div>` : '<div>No terrain modifiers — a clean shot.</div>'}
      ${p.splash.length ? `<div class="preview-note good">Splash hits ${p.splash.map(u => u.name).join(', ')} for ${p.splashDamage}.</div>` : ''}
      ${p.counter
        ? `<div class="preview-note">⚠ Counterattack: ${hovered.name} answers for ${p.counter.damage} at ${p.counter.hitChance}%.</div>`
        : `<div class="preview-note good">✓ No counterattack — ${p.lethal ? 'the target falls' : 'outside their range'}.</div>`}
      <div><b>Click ${hovered.name} to commit the attack.</b></div>`;
    return;
  }
  if (sel && hovered && hovered.side === 'player' && sel.heals && healableAllies(sel).includes(hovered)) {
    body.innerHTML = `<div class="vs-row"><span>✚ ${sel.name}</span><span class="arrow">mends</span><span>${hovered.name}</span></div>
      <div class="preview-nums"><div><b>+${healAmount(sel, hovered)}</b><span>HP restored</span></div>
      <div><b>${hovered.hp}→${hovered.hp + healAmount(sel, hovered)}</b><span>Health</span></div>
      <div><b>100%</b><span>Always lands</span></div></div>
      <div><b>Click ${hovered.name} to heal.</b></div>`;
    return;
  }
  body.textContent = sel
    ? `${sel.name} selected. Hover an enemy inside the orange attack band for exact damage, hit %, crit and counterattack — before you commit.`
    : 'Select a hero, move into range, then hover an enemy: exact damage, hit chance, crit and counterattack appear here before you commit.';
}

// ---------------------------------------------------------------------- input
async function handleTile(x, y) {
  if (state.busy || state.over || state.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  const sel = state.selected;

  if (sel && !sel.acted) {
    if (clicked && clicked.side === 'enemy' && targetableEnemies(sel).includes(clicked)) {
      const attacker = sel;
      select(null);
      const ended = await doAttack(attacker, clicked);
      if (!ended) { const n = nextReadyHero(attacker); if (n) select(n); else setLog('Every hero has acted. Press E to end the turn.'); refreshHud(); }
      return;
    }
    if (clicked && healableAllies(sel).includes(clicked)) {
      const cleric = sel;
      select(null);
      await doHeal(cleric, clicked);
      const n = nextReadyHero(cleric); if (n) select(n);
      refreshHud();
      return;
    }
    if (state.moveTiles && state.moveTiles.has(key(x, y)) && !(x === sel.x && y === sel.y)) {
      const spot = state.moveTiles.get(key(x, y));
      state.preMove = { x: sel.x, y: sel.y };
      state.busy = true;
      state.moveTiles = null;
      await animateMove(sel, spot.path);
      sel.moved = true;
      state.busy = false;
      sfx.moveDone();
      const targets = targetableEnemies(sel);
      const heals = healableAllies(sel);
      setLog(targets.length
        ? `${sel.name} moved ${sel.movedTiles} tiles${sel.charge && sel.movedTiles >= 3 ? ' — CHARGE ready!' : ''}. ${targets.length} enemy in range: hover for the damage preview, click to strike. Esc undoes the move.`
        : heals.length
          ? `${sel.name} is in position. Click a wounded ally to heal, or Wait.`
          : `${sel.name} moved. No target in range — Wait to finish, or Esc to undo the move.`);
      refreshHud();
      return;
    }
  }
  if (clicked && clicked.side === 'player') {
    if (clicked.acted) { setLog(`${clicked.name} has already acted this turn.`); select(clicked); return; }
    select(clicked);
    setLog(`${clicked.name} ready. Blue = move range, orange = attack range from here. ${clicked.ability}`);
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    select(null);
    setLog(`${clicked.name}: ${clicked.ability} Red tiles show everywhere it can strike next phase.`);
    refreshHud();
    return;
  }
  select(null);
  refreshHud();
}

canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / TILE);
  const y = Math.floor((e.clientY - rect.top) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
  if (!state.hover || state.hover.x !== x || state.hover.y !== y) {
    state.hover = { x, y };
    state.cursor = { x, y };
    refreshHud();
  }
});
canvas.addEventListener('click', e => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / TILE);
  const y = Math.floor((e.clientY - rect.top) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) handleTile(x, y);
});

document.addEventListener('keydown', e => {
  if (!$('help-modal').hidden) { if (e.key === 'Escape' || e.key === 'Enter') $('help-modal').hidden = true; return; }
  if (!$('overlay').hidden) { if (e.key === 'Enter') $('overlay-button').click(); return; }
  const k = e.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    e.preventDefault();
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[k][1])),
    };
    state.hover = { ...state.cursor };
    refreshHud();
  } else if (k === 'enter' || k === ' ') {
    e.preventDefault();
    handleTile(state.cursor.x, state.cursor.y);
  } else if (k === 'tab') {
    e.preventDefault();
    const n = nextReadyHero(state.selected);
    if (n) { select(n); setLog(`${n.name} ready. ${n.ability}`); }
  } else if (k === 'e') {
    endTurn();
  } else if (k === 'escape') {
    const sel = state.selected;
    if (sel && sel.moved && !sel.acted && state.preMove && !state.busy) {
      sel.x = state.preMove.x; sel.y = state.preMove.y;
      sel.px = sel.x; sel.py = sel.y;
      sel.moved = false; sel.movedTiles = 0;
      select(sel);
      setLog(`Move undone. ${sel.name} is back where the turn began.`);
    } else select(null);
  } else if (k === 'h') {
    $('help-modal').hidden = false;
  }
});

$('btn-end').addEventListener('click', endTurn);
$('btn-restart').addEventListener('click', () => { if (!state.busy) startLevel(state.levelIndex, true); });
$('btn-help').addEventListener('click', () => { $('help-modal').hidden = false; });
$('help-close').addEventListener('click', () => { $('help-modal').hidden = true; });
$('btn-sound').addEventListener('click', () => {
  setSoundEnabled(!soundEnabled());
  $('btn-sound').textContent = `Sound: ${soundEnabled() ? 'on' : 'off'}`;
  if (soundEnabled()) sfx.select();
});
$('overlay-button').addEventListener('click', () => { if (overlayAction) overlayAction(); });

// ------------------------------------------------------------------ main loop
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.frozen) {
    for (const f of state.floaters) f.life -= dt;
    state.floaters = state.floaters.filter(f => f.life > 0);
    for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.2);
  }
  const sel = state.selected;
  const hovered = state.hover && unitAt(state.units, state.hover.x, state.hover.y);
  let path = null;
  if (sel && state.moveTiles && state.hover && state.moveTiles.has(key(state.hover.x, state.hover.y))) {
    path = state.moveTiles.get(key(state.hover.x, state.hover.y)).path;
  }
  drawBoard(ctx, {
    level: state.level, units: state.units, time: now, phase: state.phase,
    selected: sel,
    moveTiles: state.phase === 'player' ? state.moveTiles : null,
    attackTiles: sel && state.phase === 'player' && !sel.acted ? attackTiles(state.level, sel) : null,
    targetable: sel ? targetableEnemies(sel) : [],
    healable: sel ? healableAllies(sel) : [],
    threat: hovered && hovered.side === 'enemy' && !sel
      ? threatTiles(state.level, state.units, 'enemy', hovered) : null,
    path, cursor: state.cursor,
    floaters: state.floaters, projectiles: state.projectiles,
  });
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------- demo scenes
// ?scene=cover|preview|battle|victory stages a real mid-game position of this
// same game (used for the entry screenshots; also a handy way to peek ahead).
function place(cls, x, y, hp) {
  const u = state.units.find(v => v.cls === cls && v.alive);
  if (u) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; }
  return u;
}
function setupDemoScene(scene) {
  if (scene === 'cover') {
    const knight = place('knight', 3, 4);
    place('lancer', 2, 6); place('archer', 1, 6); place('mage', 2, 3); place('cleric', 1, 4);
    select(knight);
    state.hover = { x: 5, y: 4 };
    state.cursor = { x: 5, y: 4 };
    setLog('Knight selected: blue tiles = move range across the bridge, orange = attack range. Hover a tile to see the path.');
    refreshHud();
  } else if (scene === 'preview') {
    state.turn = 3; state.score = 420;
    place('knight', 6, 4, 29); place('lancer', 7, 5, 24);
    const archer = place('archer', 9, 3, 23); // hill: +2 ATK, range 2-4
    place('mage', 6, 3, 17); place('cleric', 5, 4, 25);
    place('raider', 7, 4, 19); const brute = place('brute', 9, 5, 31);
    place('skirmisher', 10, 6, 22); place('hexer', 10, 4, 20);
    const second = state.units.filter(u => u.cls === 'raider')[1];
    if (second) { second.x = 8; second.y = 5; second.px = 8; second.py = 5; second.hp = 14; }
    archer.moved = true; archer.movedTiles = 3;
    select(archer);
    state.moveTiles = null;
    state.hover = { x: brute.x, y: brute.y };
    state.cursor = { x: brute.x, y: brute.y };
    setLog('Archer on the hill outranges the Brute: the preview shows damage, hit %, crit — and no counterattack.');
    refreshHud();
  } else if (scene === 'battle') {
    state.turn = 4; state.score = 760;
    state.phase = 'enemy';
    place('knight', 7, 2, 21); place('lancer', 7, 5, 12); // knight in forest cover
    place('archer', 5, 6, 23); place('mage', 5, 3, 15); place('cleric', 4, 4, 25);
    const brute = place('brute', 7, 3, 18);
    place('raider', 8, 4, 9); place('skirmisher', 9, 6, 22); place('hexer', 9, 3, 20);
    const second = state.units.filter(u => u.cls === 'raider')[1];
    if (second) { second.alive = false; second.hp = 0; }
    state.kills = 1;
    state.floaters = [
      { x: 7, y: 5, text: 'CRIT −16!', color: '#ffd75e', size: 30, life: 1.35 },
      { x: 7, y: 2, text: 'MISS — forest cover!', color: '#cfd8dc', size: 20, life: 1.5 },
      { x: 8, y: 4, text: '−9', color: '#ffb59f', size: 26, life: 1.2 },
    ];
    state.projectiles = [{ kind: 'fire', x: 8.1, y: 3.4, t: 0.55, dx: -1, dy: 1 }];
    brute.flash = 0.55;
    state.cursor = { x: 7, y: 3 };
    state.hover = { x: 7, y: 3 };
    setLog('ENEMY PHASE — Brute crits the Lancer for 16, the Knight dodges in the forest, and a hex is already in the air.');
    refreshHud();
  } else if (scene === 'victory') {
    state.turn = 6; state.score = 1480; state.kills = 5;
    place('knight', 7, 4, 24); place('lancer', 8, 5, 19);
    place('archer', 6, 6, 23); place('mage', 6, 3, 17); place('cleric', 5, 4, 25);
    for (const e of enemies()) { e.alive = false; e.hp = 0; }
    state.floaters = [{ x: 8, y: 4, text: 'KO!', color: '#ffffff', size: 32, life: 1.5 }];
    checkEnd(); // adds clear + speed + survivor bonuses to the 1480
    refreshHud();
  }
}

startLevel(0, false);
if (demoScene) setupDemoScene(demoScene);
else select(nextReadyHero(null));
requestAnimationFrame(frame);
