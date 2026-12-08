# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lacolavietnam/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lacolavietnam/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Lantern League — Harbor Cup Final** is a complete 6v6 arcade soccer game that
runs offline in a desktop browser from static files. Lead the Harbor Teals
(teal) against the Coral Rovers in a sunset dockside stadium: dribble, pass,
charge your shots, tackle, and beat the AI goalkeeper across a full
90-minute match clock (three real minutes), with three difficulty levels,
live commentary, synthesised crowd and whistle audio, goal celebrations with
confetti, throw-ins, corners, goal kicks, post rebounds and a full-time
result screen with a rematch button.

Controls: WASD/arrows move, Shift sprint (stamina), J or mouse click pass,
hold K/Space to charge a shot and release to fire, L/Tab switch player,
J/K tackle when defending, P/Esc pause, M mute, R restart, 1/2/3 difficulty.

## Run it

```sh
python3 -m http.server 8000
# then open http://localhost:8000/game/ in a desktop browser
```

No build step, no dependencies, no network requests — every pixel and sound
is generated in code under `game/`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
