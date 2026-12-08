# Riverside Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/fmx951066688-rgb/make-fun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/fmx951066688-rgb/make-fun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5-a-side street soccer game, entered in [make.fun's best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). It runs offline in a desktop browser from static files — no build step, no network requests.

## The game

**Riverside Rovers** (blue) take on **Harbor Athletic** (red) in a two-minute street cup on a walled pitch — boards keep the ball in play, so the game never stops for a throw-in. You drive the gold-ringed Rover nearest the ball; your teammates spread, press and make runs, the keeper tracks the ball and dives for saves, and the crowd in the apron jumps when the ball crosses the line.

- **Move with purpose**: WASD or arrow keys to run, **Shift** to sprint — sprinting drains stamina, and tired legs shoot weaker.
- **Pass**: **Space** passes to the best teammate in the direction you are moving; **click a teammate** to pass straight to them. Cut-out passes and interceptions are live.
- **Shoot**: **X** shoots at the far goal — shots rise off the grass, and the keeper can smother or parry them.
- **Win the ball back**: walk into the carrier and hold the press to tackle it away.
- **The match**: a live scoreboard and clock, a shot tally, a match log of goals, saves and turnovers, and a full-time whistle at 02:00 with the result. **P** pauses, **M** toggles sound, **R** restarts after full time. All sounds are synthesised live with WebAudio — whistle, kick, crowd cheer and goal horn.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html`.

## Shots

The screenshots in `screenshots/` are real renders of the game's own code, staged by `game/src/shots.js` behind `?shot=kickoff|attack|goal|fulltime` (fixed seed `riverside-5`, both teams driven by the in-game autopilot playing the real rules forward):

| file | scene |
| --- | --- |
| `1-kickoff.jpg` | title screen over the kick-off formation, 0–0, 02:00 |
| `2-attack.jpg` | mid-match: Rovers building an attack in the final third |
| `3-goal.jpg` | the ball crosses the line — GOAL banner, confetti, crowd on its feet |
| `4-fulltime.jpg` | full time — the final score and the result |
