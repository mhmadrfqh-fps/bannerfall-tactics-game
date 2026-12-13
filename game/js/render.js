// render.js — canvas painting of the battlefield.
// Flat-shaded readable tiles, class silhouettes you can tell apart at a glance,
// translucent range overlays that never hide the board, and floating feedback.

import { COLS, ROWS, TILE, terrainChar } from './maps.js';
import { key } from './grid.js';

const PLAINS = ['#86b45e', '#7cab55'];
const FOREST_FLOOR = '#5d8f4c';
const HILL_FLOOR = '#c2a468';

function tileXY(x, y) { return [x * TILE, y * TILE]; }

// Deterministic per-tile decoration so the board looks hand-placed, not noisy.
function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function drawTerrainTile(ctx, level, x, y, time) {
  const [px, py] = tileXY(x, y);
  const ch = terrainChar(level, x, y);
  ctx.fillStyle = (x + y) % 2 ? PLAINS[0] : PLAINS[1];
  if (ch === 'F') ctx.fillStyle = FOREST_FLOOR;
  if (ch === 'H') ctx.fillStyle = HILL_FLOOR;
  if (ch === 'R' || ch === 'B') ctx.fillStyle = '#c9b183';
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.') { // grass tufts
    ctx.strokeStyle = '#67984a'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const gx = px + 10 + hash(x, y, i) * 44, gy = py + 14 + hash(y, x, i + 5) * 40;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 8); ctx.stroke();
    }
  }
  if (ch === 'F') { // three pines
    const trees = [[20, 26], [44, 20], [32, 46]];
    for (const [ox, oy] of trees) {
      ctx.fillStyle = '#6b4a2c'; ctx.fillRect(px + ox - 2, py + oy + 8, 5, 8);
      ctx.fillStyle = '#245c2e';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 18); ctx.lineTo(px + ox - 12, py + oy + 4); ctx.lineTo(px + ox + 12, py + oy + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e7a3a';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 24); ctx.lineTo(px + ox - 8, py + oy - 6); ctx.lineTo(px + ox + 8, py + oy - 6);
      ctx.closePath(); ctx.fill();
    }
  }
  if (ch === 'H') { // hill mound + contour
    ctx.fillStyle = '#a98850';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 42, 26, 14, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d6bc82';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 34, 17, 9, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#8a6d3c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px + 32, py + 44, 27, 13, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  if (ch === 'W') { // river with drifting sparkle
    ctx.fillStyle = '#2e7fb8'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#3590cc'; ctx.fillRect(px, py, TILE, TILE / 2);
    ctx.strokeStyle = '#a8dcff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const wy = py + 18 + i * 26 + Math.sin(time / 700 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 10, wy); ctx.quadraticCurveTo(px + 22, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 44, wy + 4, px + 54, wy);
      ctx.stroke();
    }
  }
  if (ch === 'B') { // plank bridge over water
    ctx.fillStyle = '#2e7fb8'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#9a6b42'; ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = '#b08254';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 16, py + 10, 12, TILE - 20);
    ctx.fillStyle = '#6e4c2a';
    ctx.fillRect(px, py + 6, TILE, 5); ctx.fillRect(px, py + TILE - 11, TILE, 5);
  }
  if (ch === 'R') { // worn road stones
    ctx.fillStyle = '#b39a6b';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 12 + hash(x, y, i + 9) * 40, py + 12 + hash(y, x, i + 3) * 40, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(20,40,20,.18)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function overlayTile(ctx, x, y, fill, stroke) {
  const [px, py] = tileXY(x, y);
  ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5); }
}

// ---- unit silhouettes: one unmistakable shape per class ----
function drawUnitBody(ctx, u, cx, cy, bob) {
  const s = u.boss ? 1.18 : 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(s, s);
  // shadow + team base
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(0, 22, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#2f6fb2' : '#a83226';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 21, 19, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

  const body = u.color, trim = u.trim, skin = '#f0c8a0';
  ctx.lineJoin = 'round';
  if (u.cls === 'knight' || u.cls === 'brute' || u.cls === 'warlord') {
    // broad armoured torso, horned/plumed helm, big shield
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-14, 20); ctx.lineTo(-11, -6); ctx.lineTo(11, -6); ctx.lineTo(14, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-11, 4, 22, 4);
    ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(0, -13, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9, -13, 18, 7);
    ctx.fillStyle = u.side === 'player' ? '#b33a2b' : '#2b2b2b';
    ctx.beginPath(); ctx.moveTo(-2, -22); ctx.quadraticCurveTo(8, -26, 12, -18); ctx.lineTo(3, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.side === 'player' ? '#2f6fb2' : '#6e1420';
    ctx.beginPath(); ctx.moveTo(-20, -4); ctx.lineTo(-7, -4); ctx.lineTo(-7, 12); ctx.lineTo(-13.5, 19); ctx.lineTo(-20, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(23, -12); ctx.stroke(); // raised blade
  } else if (u.cls === 'archer' || u.cls === 'skirmisher') {
    // slim hooded figure with a tall bow
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-10, 20); ctx.lineTo(-6, -8); ctx.lineTo(7, -8); ctx.lineTo(11, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, -13, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(1, -11, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(14, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f3ecd9'; ctx.lineWidth = 1.5;
    const bx = 14 + 17 * Math.cos(1.25), by = 17 * Math.sin(1.25);
    ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(bx, -2 + by); ctx.stroke();
    ctx.strokeStyle = trim; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(16, -2); ctx.stroke(); // nocked arrow
  } else if (u.cls === 'mage' || u.cls === 'hexer') {
    // pointed hat, robe, glowing staff orb
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-13, 20); ctx.lineTo(-5, -10); ctx.lineTo(6, -10); ctx.lineTo(13, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -12, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(11, -16); ctx.lineTo(2, -34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-11, -18, 22, 3.5);
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, 18); ctx.lineTo(17, -16); ctx.stroke();
    const glow = 0.75 + Math.sin(performance.now() / 240 + u.id) * 0.25;
    ctx.fillStyle = u.side === 'player' ? `rgba(255,150,50,${glow})` : `rgba(190,90,255,${glow})`;
    ctx.beginPath(); ctx.arc(17, -20, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(17, -20, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'cleric') {
    // white robe, gold trim, cross staff
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-12, 20); ctx.lineTo(-6, -9); ctx.lineTo(6, -9); ctx.lineTo(12, 20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 18); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -14, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -23, 8, 3, 0, 0, Math.PI * 2); ctx.stroke(); // halo
    ctx.strokeStyle = '#8a6d3c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, 18); ctx.lineTo(15, -18); ctx.stroke();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(15, -24); ctx.lineTo(15, -12); ctx.moveTo(9.5, -19); ctx.lineTo(20.5, -19); ctx.stroke();
  } else { // lancer / raider: couched lance with pennant
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-11, 20); ctx.lineTo(-8, -7); ctx.lineTo(8, -7); ctx.lineTo(12, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(0, -13, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-8.5, -13, 17, 6);
    ctx.fillStyle = skin; ctx.fillRect(-5, -9, 10, 5);
    ctx.strokeStyle = '#8a6d3c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(26, -16); ctx.stroke(); // lance
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath(); ctx.moveTo(26, -16); ctx.lineTo(19, -13); ctx.lineTo(23, -9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.side === 'player' ? '#2f6fb2' : '#a83226';
    ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(8, -8); ctx.lineTo(19, -5); ctx.closePath(); ctx.fill(); // pennant
  }

  if (u.flash > 0) { // hit flash
    ctx.globalAlpha = Math.min(0.75, u.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -2, 17, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // class glyph badge + HP bar (unscaled, always readable)
  const bx = cx - 24, by = cy - 30 + bob;
  ctx.fillStyle = u.side === 'player' ? '#2f6fb2' : '#a83226';
  ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(u.glyph, bx, by + 0.5);

  const w = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(10,18,10,.8)'; ctx.fillRect(cx - w / 2 - 1, cy + 25 + bob, w + 2, 8);
  ctx.fillStyle = frac > 0.5 ? '#57c84e' : frac > 0.28 ? '#e0a52e' : '#d8402e';
  ctx.fillRect(cx - w / 2, cy + 26 + bob, w * frac, 6);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Verdana, sans-serif';
  ctx.fillText(`${u.hp}`, cx, cy + 29.5 + bob);
}

export function drawBoard(ctx, view) {
  const { level, units, time } = view;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, level, x, y, time);

  // enemy threat preview while hovering an enemy
  if (view.threat) for (const k of view.threat) {
    const [x, y] = k.split(',').map(Number);
    overlayTile(ctx, x, y, 'rgba(168,50,38,.28)');
  }
  // move range (blue) first, attack range (orange) painted over it so a
  // melee hero's orange ring is never hidden under his own blue tiles
  if (view.moveTiles) for (const t of view.moveTiles.values()) {
    overlayTile(ctx, t.x, t.y, 'rgba(60,140,255,.40)', 'rgba(170,215,255,.75)');
  }
  if (view.attackTiles) for (const t of view.attackTiles) {
    overlayTile(ctx, t.x, t.y, 'rgba(255,140,40,.38)', 'rgba(255,180,70,.9)');
  }
  // planned path
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([2, 9]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * TILE + 32, cy = p.y * TILE + 32;
      i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const end = view.path[view.path.length - 1];
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(end.x * TILE + 32, end.y * TILE + 32, 13, 0, Math.PI * 2); ctx.stroke();
  }
  // targetable enemies pulse with a red reticle
  if (view.targetable) for (const u of view.targetable) {
    const cx = u.x * TILE + 32, cy = u.y * TILE + 32;
    const r = 27 + Math.sin(time / 180) * 3;
    ctx.strokeStyle = '#ff4030'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ff4030';
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * (r + 7), cy + dy * (r + 7));
      ctx.lineTo(cx + dx * r - dy * 5, cy + dy * r - dx * 5);
      ctx.lineTo(cx + dx * r + dy * 5, cy + dy * r + dx * 5);
      ctx.closePath(); ctx.fill();
    }
  }
  if (view.healable) for (const u of view.healable) {
    ctx.strokeStyle = '#57e88a'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(u.x * TILE + 32, u.y * TILE + 32, 27, 0, Math.PI * 2); ctx.stroke();
  }

  // units, back row first
  const sorted = units.filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const cx = u.px * TILE + 32 + (u.lungeX || 0);
    const cy = u.py * TILE + 34 + (u.lungeY || 0);
    const idle = view.selected === u ? Math.sin(time / 200) * 2.5 : Math.sin(time / 600 + u.id * 1.7) * 1.2;
    if (view.selected === u) {
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(u.px * TILE + 32, u.py * TILE + 55, 26, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (u.side === 'player' && u.acted && view.phase === 'player') ctx.globalAlpha = 0.55;
    drawUnitBody(ctx, u, cx, cy, idle);
    ctx.globalAlpha = 1;
    if (u.side === 'player' && !u.acted && view.phase === 'player' && view.selected !== u) {
      // "ready" sparkle so unspent heroes are obvious
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath(); ctx.arc(u.px * TILE + 54, u.py * TILE + 12 + Math.sin(time / 260 + u.id) * 2, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6d3c'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  // projectiles (arrows, fireballs, smite bolts, heal motes)
  for (const p of view.projectiles || []) {
    const x = p.x * TILE + 32, y = p.y * TILE + 26 - Math.sin(p.t * Math.PI) * 26;
    if (p.kind === 'arrow') {
      ctx.strokeStyle = '#5a3d20'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - p.dx * 13, y - p.dy * 13); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'heal') {
      ctx.fillStyle = '#7dff9a'; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eaffea'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = p.kind === 'hex' ? '#c07dff' : '#ff8c30';
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // floating combat text: damage, MISS with reason, CRIT, heals
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of view.floaters || []) {
    const alpha = Math.max(0, Math.min(1, f.life / 0.45));
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${f.size || 24}px Verdana, sans-serif`;
    const fx = f.x * TILE + 32, fy = f.y * TILE + 6 - (1.6 - f.life) * 26;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,16,10,.85)';
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }

  // keyboard / mouse cursor
  if (view.cursor) {
    const [px, py] = tileXY(view.cursor.x, view.cursor.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    const c = 13, m = 3;
    for (const [sx, sy, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + sx * TILE + dx * m, py + sy * TILE + dy * (m + c));
      ctx.lineTo(px + sx * TILE + dx * m, py + sy * TILE + dy * m);
      ctx.lineTo(px + sx * TILE + dx * (m + c), py + sy * TILE + dy * m);
      ctx.stroke();
    }
  }
  void key;
}
