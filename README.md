# Sundara Patrol — Dusk Archipelago Rescue

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/kikiady09-commits/flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/kikiady09-commits/flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An original flight game built for the [make.fun](https://make.fun) bounty
"Make the best flight game". At dusk over the Ember Coast archipelago, you
fly the twin-prop seaplane *Arunika* through eight golden rescue rings that
mark the safe channel between the islands — minding fuel, hull, stalls and
evening gusts — then land on the Arunika Isle strip before dark.

![Sundara Patrol](screenshots/1-cover.jpg)

## Play

Static files, no build step, no network. Serve the `game/` folder with any
static HTTP server and open it in a desktop browser:

```bash
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| `W` / `S` | throttle up / down |
| `A` / `D` or `←` / `→` | bank and turn |
| `↑` / `↓` | pitch (pull / push) |
| Mouse | steer (move off-centre) |
| `Shift` | boost (burns extra fuel) |
| `Space` | flaps / air brake |
| `G` | landing gear / pontoons |
| `C` | chase ⇄ cockpit camera |
| `P` | pause |

## The sortie

- **Eight golden rings** thread the channel north past Karang Peak, Ember
  Mountain and Sundara Crown; centring a ring earns a bonus, and the next
  gate is marked by a light pillar, a HUD diamond and the minimap.
- **Fuel and hull** make every detour a decision: boost and full throttle
  drink the tanks, and a hard arrival bends the airframe.
- **Stalls and gusts**: slow flight with the nose high drops the nose and
  sounds the horn; evening gusts off the Crown push the wings around.
- **Final approach**: gear down, flaps out, slow and level over the
  threshold — or settle the pontoons into the lagoon for a lesser ending.
- Full instruments: speed and altitude tapes, compass ribbon, throttle /
  fuel / hull bars, vertical speed, gear state and an Ember Coast minimap.
- Synthesised WebAudio: twin-engine drone that follows the throttle,
  slipstream, ring chimes, stall horn and a home-before-dark fanfare.

## Layout

- `game/index.html` + `game/style.css` — page and mission panels
- `game/src/world.js` — island heightfield, rings, runway, props
- `game/src/render.js` — painter's-algorithm 3D scene and the aircraft
- `game/src/hud.js` — instruments, compass, minimap
- `game/src/audio.js` — synthesised engine and effects
- `game/src/main.js` — flight model, missions, game loop
- `main.ts` — hands `game/` + `screenshots/` in with a `dossier.json`
  (`MAKEFUN_OUTPUT_DIR=out node main.ts`)

MIT licensed — see `LICENSE`.
