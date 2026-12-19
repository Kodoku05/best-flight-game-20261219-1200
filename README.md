# EMBERWING — Coast Courier

[![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Kodoku05/best-flight-game-20261219-1200/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Kodoku05/best-flight-game-20261219-1200/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

A complete, original flight game that plays offline in a desktop browser
from its own static files — entered in make.fun's
[best flight game](https://make.fun/c/best-flight-game-20261219-1200) bounty.

You are the Ember Island air-mail pilot. Six sorties over one island —
Ember Town and its harbour, the west-meadow airstrip, a mesa canyon, pine
highlands, a wind farm and a lighthouse point:

1. **Dawn Ring Run** — thread 12 courier rings at golden dawn
2. **Mail Drop** — parachute 5 mail crates onto marked pads (Space)
3. **Canyon Slalom** — 10 low gates down the mesa channel against the clock
4. **Night Landing** — lit approach rings, then a graded touchdown
5. **Storm Rescue** — 3 boat beacons in rain and strong wind, then land
6. **Free Flight** — sunset landmark tour, no clock

## Flying

- **W / S** throttle (or mouse wheel) · **mouse or ↑ ↓** pitch · **A / D or ← →** bank
- **Q / E** rudder · **Shift** boost · **B** air brake · **F** flaps · **G** gear
- **Space** drop crate · **C** camera (chase / cockpit / tower) · **P** pause · **M** sound

Throttle and turn discipline matter: stall below flying speed, fuel burns
faster on boost, hull takes damage from hard arrivals, and landings are
graded on sink rate, centreline, speed and alignment. All sound — engine,
wind, ring chimes, warnings, thunder — is synthesized with WebAudio; the
♪ SOUND toggle is always on screen.

The cockpit view carries six lit gauges (airspeed, horizon, altitude,
heading, vertical speed, fuel), gear/flap/stall/boost annunciators, a
moving yoke and throttle quadrant. The chase HUD shows speed and altitude
tapes, a compass ribbon, mission card with objective pips, an island
minimap with course line, and throttle/fuel/hull bars.

## Run it

Serve `game/` with any static server, or:

```sh
node serve.ts        # http://localhost:8080
```

No build step, no network requests, no libraries — a hand-written software
3D renderer (terrain mesh, water, sky, landmarks) on a 2D canvas.

## Layout

- `game/index.html` — page shell and sound/pause/mission buttons
- `game/src/main.js` — game state, mission logic, menus, debriefs, screenshot scenes
- `game/src/render.js` — projection, sky, terrain, runway, landmarks, rings, weather
- `game/src/aircraft.js` — chase-view plane and lit cockpit
- `game/src/hud.js` — tapes, compass, mission card, minimap, warnings
- `game/src/physics.js` — flight model, stall, wind, fuel, damage, landing grade
- `game/src/terrain.js` — deterministic island heightfield and placed landmarks
- `game/src/missions.js` — the six sorties, skies and palettes
- `game/src/audio.js` — synthesized WebAudio sound bank
- `game/src/input.js` — keyboard and mouse controls
- `game/src/config.js` — shared constants
- `main.ts` — Node 22 entry that hands the game in and writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game's own code

MIT licensed. Built for the make.fun bounty; idea, art, sounds and names
are original.
