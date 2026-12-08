# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lacolavietnam/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lacolavietnam/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Lantern League — Harbor Cup** is a complete 6v6 arcade soccer game that
runs offline in a desktop browser from static files. From the menu pick a
**Harbor Cup run** — a three-round knockout bracket (quarter-final v the
Sunset Gulls, semi-final v the Midnight Mariners, final v the Coral
Rovers) with a stronger, differently-kitted rival each round, a bracket
screen between ties, elimination on defeat and golden-goal extra time
then penalties to settle drawn ties — or a **single match** against the
Coral Rovers, plus a full how-to-play screen. Lead the Harbor Teals
(teal) in a sunset dockside stadium: dribble, pass, charge your shots,
tackle, and beat the AI goalkeeper across a full 90-minute match clock
(three real minutes), with three difficulty levels (clickable on the
menu), live commentary, synthesised crowd and whistle audio, throw-ins,
corners, goal kicks, post rebounds and a full-time result screen with a
rematch button. The sunset deepens into a floodlit night as the clock
runs, the crowd does the Mexican wave under rippling flags and phone
torches, and every goal triggers confetti cannons, sweeping spotlights,
a corner-flag celebration and a skippable slow-motion replay zoomed
toward the goal.

Controls: menu — ↑/↓ + Enter, or click; C cup run, S single match,
H how to play, 1/2/3 difficulty. In a match: WASD/arrows move, Shift
sprint (stamina), J or mouse click pass, I through ball in behind the
defence, hold K/Space to charge a shot and release to fire (mid-power
strikes curl toward the far corner), L/Tab switch player, J/K tackle
when defending — late lunges risk a foul, a yellow card and, on a second
booking, the sin-bin. P/Esc pause, M mute, R restart. Teammates make
off-ball runs, both teams press in two layers over a compact block, and
keepers read the shot's flight (curl included) before diving.

## Run it

```sh
python3 -m http.server 8000
# then open http://localhost:8000/game/ in a desktop browser
```

No build step, no dependencies, no network requests — every pixel and sound
is generated in code under `game/`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
