# TIDEBOUND BANNER

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nothingwin/tidebound-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nothingwin/tidebound-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Turn-based tactics on the lantern river. A banner company of six holds
the fords against ash raiders across **3 maps** — the Ashen Ford, the
Lantern Marsh, and Banner Keep, where the Ash Warlord waits. Units act
in **initiative order** by speed; every turn is move-then-act on a
12×6 grid where pinewood and forts soak damage, high ground hits
harder (and extends a longbow's range), marsh slows the heavy, the
river is impassable except the bridge, and shrine lanterns mend
whoever holds them. A **damage forecast** shows damage, crit chance
and the counter before you commit. If Sera the Banneret falls, the
company breaks.

**Systems:** 3 campaign maps with par rounds and S/A/B/C grades, 6
party classes (Banneret, Lancer, Longbow, Embermage, Mender, Scout)
with signature skills — Rally, Charge, Volley, Emberburst, Mend,
Second Wind — 5 raider types including a Dread-aura boss, enemy AI
that hunts your banner and mender, terrain costs/cover/height,
counterattacks, crits, 3 difficulties, score, achievements,
localStorage campaign progress, synthesized WebAudio score and SFX
(no audio files), mouse + keyboard, projectile/impact FX, and staged
peak-moment screenshots frozen at the instant of impact.

## Play

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Controls: click a blue tile to move, click a red target for the
forecast, click again to strike · arrows + Enter · F skill · E wait ·
U undo move · Tab cycle target · H field manual · M mute · R restart.

## Structure

- `game/index.html` — canvas shell (1280×480 landscape)
- `game/src/config.js` — terrain, classes, maps, difficulties
- `game/src/sim.js` — state, Dijkstra movement, combat, forecast, AI
- `game/src/render.js` — painted board, hero-scale units, panel, title/help/victory
- `game/src/fx.js` — projectile arcs, impact starbursts, buff markers, glow particles, damage floaters
- `game/src/audio.js` — synthesized music + SFX
- `game/src/main.js` — input, animation, screens, staged shots
- `tests/test.mjs` — sim tests (`node tests/test.mjs`, 13 checks)
- `tools/balance.mjs` — AI-vs-AI soak per map/difficulty
- `tools/shots.mjs` — screenshot render + headless playtest

## Verification

- `node tests/test.mjs` → 13 passed (movement, ranges, forecast,
  skills, win/lose, AI-vs-AI termination on all maps/difficulties,
  determinism)
- `node tools/balance.mjs` → Banner difficulty party win rate
  24/30, 25/30, 14/30 across the three maps (AI planner, not human)
- `node tools/shots.mjs` → 4 screenshots 1280×480, each ≤256 KB,
  playtest title → battle → move → full round, 0 page errors
- 8 documented revision rounds in `REVISIONS.md` (round 6–8: hero-scale
  faction-tinted units, painted terrain, impact FX, blind duel vs v1)
