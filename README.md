# Bannerfall Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mhmadrfqh-fps/bannerfall-tactics-game/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mhmadrfqh-fps/bannerfall-tactics-game/reward.svg)](https://make.fun)

A complete turn-based tactics game in the browser: five heroes, three
battlefields, terrain that changes the plan, and an enemy banner that fights
back with a brain. Raise your banner over the Sunken Ford, survive the
Thornwood Ambush, and slay Warlord Vex at Bannerfall Keep.

## How to play

Open `game/index.html` in a desktop browser (or serve the `game/` folder with
any static server). No build step, no network, no libraries — plain HTML,
CSS and ES modules, with procedural WebAudio sound.

Each turn, every hero may **move once and act once** (attack, heal, or wait),
then the enemy force takes its phase, fastest unit first — the turn-order
strip on the right always shows who is spent, who is ready, and who is down.

- **Mouse:** click a hero (blue tiles = move range, orange = attack range,
  dotted line = path), click a tile to move, hover an enemy for the exact
  **damage preview** (damage, hit %, crit %, splash, counterattack), click to
  commit. Esc undoes a move before you act.
- **Keyboard:** arrows/WASD move the cursor, Enter confirms, Tab cycles ready
  heroes, E ends the turn, H opens help.

## The squad

| Hero | Role |
|---|---|
| Knight | Armoured melee wall; Guard aura makes adjacent allies 10% harder to hit |
| Archer | Range 2–3, 18% crit; helpless point-blank, deadly from a hill |
| Mage | Range 1–2 fireball that splashes half damage onto neighbours |
| Cleric | Heals an ally for 14 at range 1–2, or smites |
| Lancer | Move 6; moving 3+ tiles before striking adds charge damage |

Against them: charging Raiders, tank Brutes, enemy Skirmisher bowmen, splash
Hexers, and Warlord Vex himself.

## Terrain is the plan

- **Forest** +2 DEF, attackers −20% hit, move cost 2 — cover cuts both ways.
- **Hill** +2 ATK, +1 DEF, +1 range for ranged units, move cost 2.
- **River** impassable; the **bridge** is a chokepoint one Knight can hold.
- Defenders **counterattack** at half strength if you stand in their range —
  the preview warns you before you commit, and misses explain themselves
  ("MISS — forest cover!").

## Strategy in one breath

Hold the bridge with the Knight, park the Archer on a hill where she
outranges everyone, soften clumps with Mage splash, charge isolated targets
with the Lancer, and keep the Cleric behind the line — the AI focuses wounded
heroes and hunts your healer. Score rewards damage, KOs, survivors, and fast
clears across the three-level campaign; heroes recover half their wounds
between battles.

## Layout

- `game/index.html` + `game/css/board.css` — page and command panels
- `game/js/maps.js` — terrain and the three battlefields
- `game/js/units.js` — the ten classes and their silhouettes' stats
- `game/js/grid.js` — Dijkstra move ranges, paths, threat maps
- `game/js/combat.js` — damage preview maths and strike resolution
- `game/js/ai.js` — enemy scoring: kills, focus fire, cover, threat avoidance
- `game/js/render.js` — canvas battlefield, overlays, floating feedback
- `game/js/audio.js` — synthesised WebAudio effects, no audio files
- `game/js/main.js` — state, input, turn flow, HUD, demo scenes
  (`?scene=cover|preview|battle|victory`)
- `main.ts` — hands `game/` + `screenshots/` in and writes `dossier.json`

MIT licensed. Built for the make.fun best turn-based tactics game bounty.
