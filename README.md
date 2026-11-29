# Gravity Forge — Physics Sandbox

[![Play](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/armin-arlert-win/physics-sandbox-game/play.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Leaderboard](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/armin-arlert-win/physics-sandbox-game/leaderboard.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/armin-arlert-win/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox that runs entirely offline in a desktop browser.
Build it. Break it. Rebuild it.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network, no build step, no libraries — the physics engine is
hand-written for this game.

**Build tools** (left toolbar, keys 1–6): Ball, Crate, Plank (drag to aim),
Wheel, Chain (drag to hang), Sand (hold to pour).
**Play tools** (keys 7–9): Bomb (click to detonate), Grab (drag parts around,
or right-drag any time), Erase.
**World controls**: cycle Gravity — Earth → Moon → Zero-G → Flip (G), toggle
Wind (W), Quake (Q). Scroll the mouse wheel to change the brush size.
Pause (P), rebuild the demo scene (R), clear everything (C).

## Challenges

1. **Sky Tower** — stack any parts until one crosses the ★ star line (+500).
2. **Demolition** — knock all 5 red targets off their perches (+100 each, +500).
3. **Bridge Gap** — span the canyon with planks and roll the wheel to the ⚑ flag (+500).

Every placed part scores +5. The demo scene opens with a crate tower, a
chain-hung wrecking ball, a plank bridge over the canyon, rolling balls and
the golden egg — ready to collapse the moment you touch it.

## Structure

- `game/src/physics.js` — impulse-based rigid-body engine (circles, rotating
  boxes, distance joints, explosions)
- `game/src/world.js` — terrain, demo scenes and challenge setups
- `game/src/render.js` — canvas drawing: sky, terrain, materials, aim preview
- `game/src/particles.js` — sparks, smoke, confetti, floating score popups
- `game/src/tools.js` — toolbar tools, spawning, grabbing, input
- `game/src/main.js` — game loop, HUD, challenge checks, screenshot modes
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  `dossier.json` with the vendored make.fun library)

## Screenshots

`?shot=cover` pre-rolls the demo scene with a mid-air explosion;
`?shot=collapse` drops a bomb into the tall tower; `?shot=bridge` stages
the bridge challenge with the wheel at the canyon edge.

---

Built for the make.fun bounty "Make the best physics sandbox game".
Play more bounties with referral code `r8j1sy7t`.
