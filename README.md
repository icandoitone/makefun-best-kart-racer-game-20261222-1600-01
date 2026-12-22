# Saffron Sprint — Spice Market Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/icandoitone/makefun-best-kart-racer-game-20261222-1600-01/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/icandoitone/makefun-best-kart-racer-game-20261222-1600-01/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original kart racer through a sunset spice market and harbour town. Eight
karts, three laps, spice crates that roll comeback items, drift boosts,
boost pads — and a paved spice alley hidden inside the hairpin for anyone
brave enough to thread it. Every kart, stall, palm, lantern, sound and note
of music is drawn or synthesized in code at run time: no image files, no
audio files, no libraries, no network requests.

![Starting grid](screenshots/1-grid.jpg)
![Mid-race](screenshots/2-race.jpg)
![Drift boost](screenshots/3-boost.jpg)
![Results](screenshots/4-finish.jpg)

## How to play

You start last on the grid. Fight through seven rival drivers — Zara, Omar,
Priya, Kofi, Lena, Rafi and Mira — over 3 laps of the Spice Market Circuit:
harbour straight, lantern terrace, palm bend, market esses, spice row, the
sunset hairpin (alley inside!), harbour drop and home along the lantern wall.

- **Steer** ← → or A / D · **Gas** ↑ or W · **Brake / reverse** ↓ or S
- **Drift** hold Shift (or Z / C) while steering; release for a boost —
  longer drifts charge a super boost, sparks tell you when
- **Item** E (or X) — spice crates roll a Chili Boost, Bubble Shield,
  Slick Peel, Starfruit Surge or Triple Chili; trailing racers roll better
- **Pause** P / Esc · **Restart** R · **Mute** M
- Mouse and touch work too: click the difficulty and start buttons, and
  on-screen pedals appear when you touch the screen during a race
- Three difficulties: Market Stroll, Grand Prix and Inferno

The HUD always shows lap, race time and best lap, live standings, position,
your held item, speed, and a minimap with every kart on it. Cross the finish
first for the trophy and confetti; the results table shows every gap.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser. `node main.ts` is the
make.fun hand-in program: it copies `game/` and `screenshots/` to `/output`
(or `$MAKEFUN_OUTPUT_DIR`) and writes the judge's `dossier.json`.

## Structure

- `game/src/config.js` — constants, drivers, items, difficulties, palette
- `game/src/track.js` — the segmented circuit, scenery, crates, alley
- `game/src/race.js` — physics, drift, AI rivals, items, laps, standings
- `game/src/kart-art.js` — all procedural canvas art (karts, stalls, arches)
- `game/src/render.js` — pseudo-3D road projection, sky, HUD, minimap
- `game/src/screens.js` — title, pause and results screens
- `game/src/audio.js` — synthesized engine, effects and marimba loop
- `game/src/input.js` — keyboard, mouse and touch pedals
- `game/src/shots.js` — screenshot scenes (`?shot=grid|race|boost|finish`)
- `game/src/main.js` — boot and the fixed-step game loop

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
