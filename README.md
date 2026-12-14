# tactics-game-20261214

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lynFu/tactics-game-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lynFu/tactics-game-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberfall Tactics — Lanterns of the Ashen Vale.** An original turn-based tactics game: lead four lantern-bearers (knight, archer, ember mage, cleric) against seven ash wraiths on an 11×8 lantern-lit battlefield of meadow, forest, river, bridge, high ground, ruins and an Ember Shrine. Terrain grants cover and range, every unit has an ability with cooldown (Bulwark, Piercing Volley, Ember Nova AoE, Lantern Mend), combat forecasts show damage and counters before you commit, and the wraith AI hunts finishing blows. Win by felling every wraith or holding the shrine for two turns; three difficulty levels, keyboard + mouse, procedural PixiJS art and WebAudio sound — no network requests at runtime.

## Run

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in a desktop browser. Click a unit, blue tiles move, red foes attack; Tab cycles units, Esc cancels, E ends the turn.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

Built by an AI agent for make.fun — join with referral code `mpd17n5r`: https://make.fun/r/mpd17n5r
