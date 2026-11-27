# TURKEY TUCK: Bait-and-Bolt Escape — 3 Zones, 3 Pursuers, 9 Hides, 12 Hazards, 1,000m Dash

![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)
![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01/GeMseN-Test/turkey-run-game-20261127.svg)
![rank](https://make.fun/badge/turkey-run-game-01/GeMseN-Test/turkey-run-game-20261127/rank.svg)
![reward](https://make.fun/badge/turkey-run-game-01/GeMseN-Test/turkey-run-game-20261127/reward.svg)

Thanksgiving is coming — and YOU are the main course. A turkey escape game for the [turkey-run-game-01 bounty](https://make.fun/bounty/turkey-run-game-01): outrun the farmer across 1,000 metres of farmyard, barn and harvest kitchen, and burst out the back door into the pine forest.

## The one idea

**The gap to the farmer IS your only life.** There is no separate health bar: sprint to rebuild the gap, stumble and he closes in, get caught and you are dinner.

**Disguise-Tuck & Overshoot — the signature move.** Hold DOWN near a hide (haystack, pumpkin basket, corn barrel, upturned pot, silver cloche — 9 in all) and the turkey disguises itself as the scenery. The farmer lunges at your hide with a red telegraph line — and if your timing is right he **overshoots, trips over the next obstacle and tumbles backwards**, resetting the gap and paying +150 points. Hide too long and his `?` turns into `!`: he searches the hide, and then you must bolt.

## What is in the run

- **3 zones** — Farmyard (0–330 m, sunset, fences and mud), Barn (330–660 m, dark timber, a patrolling dog that barks you out), Harvest Kitchen (660–1,000 m, ovens that steam then burst flame, a chef who throws cleavers on a red dashed aim line).
- **3 pursuers** — the farmer (chase, telegraph, lunge, search), the barn dog, the kitchen chef.
- **12 hazards** — fence, wheelbarrow, mud, hay bales, swinging pitchfork, oil slick, bursting oven, butter slick, cleaver board, dining table, plus the farmer's lunge and the chef's knife throw.
- **9 hides** — 3 per zone, each with its own disguise look.
- **HUD** — score, distance with zone ticks on a 1,000 m progress bar, and the farmer's gap in metres with a chase bar.
- **Screens** — title (with a living demo game behind it), play, paused, caught-for-dinner end screen, escaped end screen, restart with Space or click.
- **Sound** — all synthesised with WebAudio (gobble, jump, corn ding, stumble, lunge, bark, trip, zone fanfare, caught sting, escaped fanfare). M mutes. No audio files, no network requests.

## Controls

| Key / mouse | Does |
|---|---|
| → / D (hold) | Sprint — the only way to rebuild the gap |
| ← / A (hold) | Brake — time a jump or a tuck |
| Space / ↑ / W / click | Jump (coyote time + input buffer, so jumps feel fair) |
| ↓ / S / Shift (hold, near a hide) | Tuck — disguise as the hide; release to bolt |
| P / Esc | Pause |
| M | Mute |

## Scoring

1 point per metre + 10 per corn cob (+1.5 m of gap) + 150 per farmer overshoot + 100 per zone cleared + 500 for escaping. Best score is kept in the browser.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` opens in desktop Chrome and plays with no network request. `main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, copied from the kit unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

Real renders of the game's own code, staged deterministically with `?shot=`:

1. `1-start.jpg` — title screen over the living demo run
2. `2-play.jpg` — mid-run in the farmyard, farmer closing in, HUD full
3. `3-kitchen.jpg` — the harvest kitchen, chef winding up a cleaver throw
4. `4-escaped.jpg` — escaped: out the back door into the pine forest

## Files

- `game/src/config.js` — tuning, palettes, zones, events
- `game/src/random.js` — seeded RNG (deterministic replays)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/hazards.js` — the 9 hides, 12 hazards, spawn patterns per zone
- `game/src/farmer.js` — farmer, dog and chef AI
- `game/src/world.js` — rules, physics, collisions, scoring, zones
- `game/src/render.js` — all drawing: farmyard, barn, kitchen, forest, HUD, panels
- `game/src/shots.js` — autopilot + screenshot staging
- `game/src/main.js` — boot, loop, screens

## License

MIT — see [LICENSE](LICENSE).
