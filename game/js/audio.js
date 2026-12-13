// audio.js — procedural WebAudio sound: no files, every effect is synthesised.
// Short enveloped oscillators and filtered noise, tuned per weapon and event.

let ctx = null;
let enabled = true;
export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!enabled) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, filterFreq = 1200, delay = 0) {
  if (!enabled) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const g = ac.createGain(); g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.07); },
  step() { noise(0.05, 0.04, 500); },
  moveDone() { tone(440, 0.09, 'triangle', 0.08); },
  sword() { noise(0.14, 0.14, 2600); tone(180, 0.12, 'square', 0.05, 90); },
  axe() { noise(0.18, 0.16, 900); tone(110, 0.2, 'square', 0.08, 55); },
  bow() { tone(900, 0.16, 'sine', 0.09, 240); noise(0.08, 0.06, 3400); },
  fireball() { noise(0.35, 0.16, 700); tone(220, 0.35, 'sawtooth', 0.06, 60); },
  smite() { tone(1180, 0.25, 'sine', 0.1, 1560); tone(590, 0.25, 'triangle', 0.07); },
  lance() { noise(0.12, 0.12, 2000); tone(320, 0.14, 'triangle', 0.09, 140); },
  miss() { noise(0.16, 0.08, 1800); tone(520, 0.16, 'sine', 0.05, 300); },
  crit() { tone(880, 0.1, 'square', 0.1); tone(1320, 0.22, 'square', 0.1, null, 0.09); noise(0.2, 0.14, 2400, 0.05); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.09, null, i * 0.09)); },
  death() { tone(300, 0.45, 'triangle', 0.12, 70); noise(0.3, 0.08, 600); },
  turnPlayer() { tone(523, 0.14, 'triangle', 0.1); tone(784, 0.2, 'triangle', 0.1, null, 0.12); },
  turnEnemy() { tone(392, 0.16, 'triangle', 0.1); tone(262, 0.26, 'triangle', 0.1, null, 0.13); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.12, null, i * 0.15)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.19)); },
  denied() { tone(160, 0.14, 'square', 0.07); },
};
export function weaponSfx(weapon) {
  return { sword: sfx.sword, axe: sfx.axe, bow: sfx.bow, fireball: sfx.fireball, smite: sfx.smite, lance: sfx.lance }[weapon] || sfx.sword;
}
