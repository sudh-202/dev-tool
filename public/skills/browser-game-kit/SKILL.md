---
name: browser-game-kit
description: Use when making or improving a browser game (HTML5, three.js, 2D or 3D). Reuses 20 open-source repos for engine, physics, effects, world generation, sound, controls, multiplayer and publishing instead of writing them from scratch.
---

# Browser game kit

Do not write engines, physics, collision, effects, map generation or sound code from scratch. Take it from the repos below. Use only the ones the game needs.

## Steps

1. Choose one engine. 3D: Three.js (default), Babylon.js (more built in) or PlayCanvas. 2D or pixel art: LittleJS.
2. Start with Vite: `npm create vite@latest my-game -- --template vanilla-ts`, then install only what you use.
3. Before using a library, read its README for the current API: versions change, so do not write calls from memory.
4. Build the core loop first (move, collide, score, restart), then looks and sound.
5. Support keyboard and touch from the start.
6. Run the game in a browser, check the frame rate and collisions, fix, repeat.
7. Check each licence before publishing. LYGIA is free for non-commercial use only; ask the user before using it in anything that earns money.

A good default for a 3D action or racing game: three + @dimforge/rapier3d-compat + postprocessing + camera-controls + zzfx + nipplejs.

Notes: with `@dimforge/rapier3d-compat`, run `await RAPIER.init()` before creating the world. ZzFX and other audio starts only after the player's first tap or key press. postprocessing replaces the plain `renderer.render` call with its `EffectComposer`. WaveFunctionCollapse is C#: use it as the reference for the algorithm, or generate maps offline and load them as data. Q1K3 and WebGL Fluid Simulation are sources to read and adapt, not packages.

## The repos

### Pick one engine

- **Three.js** — The standard library for 3D in the browser. Licence: MIT. https://github.com/mrdoob/three.js — `npm install three`
- **Babylon.js** — A complete 3D game engine for the web. Licence: Apache-2.0. https://github.com/BabylonJS/Babylon.js — `npm install @babylonjs/core`
- **PlayCanvas** — A web game engine on WebGL2 and WebGPU that runs on desktop and mobile. Licence: MIT. https://github.com/playcanvas/engine — `npm install playcanvas`
- **LittleJS** — A tiny engine for 2D pixel games and platformers, with no dependencies. Licence: MIT. https://github.com/KilledByAPixel/LittleJS — `npm install littlejsengine`
- **Q1K3** — A complete tiny first-person shooter to read and learn from. Licence: MIT. https://github.com/phoboslab/q1k3 — copy from the source

### Make it look good

- **Postprocessing** — Cinematic bloom, depth of field and colour grading for three.js. Licence: Zlib. https://github.com/pmndrs/postprocessing — `npm install postprocessing`
- **LYGIA** — Water, lighting and material shader functions. Free for non-commercial use only; commercial use needs a paid licence. Licence: Prosperity 3.0. https://github.com/patriciogonzalezvivo/lygia — `npm install lygia`
- **00GameDevs VFX** — 100+ explosion, lightning and magic effects for three.js, made in code with no image files. Licence: MIT. https://github.com/00vchannel/00GameDevs-VFX-Library — `npm i github:00vchannel/00GameDevs-VFX-Library`
- **WebGL Fluid Simulation** — Real-time fluid and smoke that runs in the browser, on phones too. Licence: MIT. https://github.com/PavelDoGreat/WebGL-Fluid-Simulation — copy from the source
- **Spark** — Shows photo-real 3D Gaussian splat scenes inside three.js. Licence: MIT. https://github.com/sparkjsdev/spark — `npm install @sparkjsdev/spark`

### Generate the world

- **WaveFunctionCollapse** — The algorithm that generates endless maps and tiles from one small example. Licence: MIT. https://github.com/mxgmn/WaveFunctionCollapse — copy from the source
- **EZ-Tree** — Makes trees and forests in code for three.js. Licence: MIT. https://github.com/dgreenheck/ez-tree — `npm install @dgreenheck/ez-tree`
- **Procedural Terrains** — Generates mountains, tiles and endless terrain for three.js. Licence: MIT. https://github.com/ZyFou/ProceduralTerrains — `npm install procedural-terrains`

### Game feel

- **Rapier** — Fast 2D and 3D physics: collisions, gravity and rigid bodies. Licence: Apache-2.0. https://github.com/dimforge/rapier — `npm install @dimforge/rapier3d-compat`
- **Camera Controls** — Smooth camera movement for three.js: follow, orbit, zoom and fly-to. Licence: MIT. https://github.com/yomotsu/camera-controls — `npm install camera-controls`
- **ZzFX** — Shooting, explosion and jump sounds from a short list of numbers, with no audio files. Licence: MIT. https://github.com/KilledByAPixel/ZzFX — `npm install zzfx`
- **Anime.js** — Animates health bars, menus, scores and screen transitions. Licence: MIT. https://github.com/juliangarnier/anime — `npm install animejs`
- **nipplejs** — An on-screen joystick for touch screens. Licence: MIT. https://github.com/yoannmoinet/nipplejs — `npm install nipplejs`

### Multiplayer and publishing

- **Trystero** — Peer-to-peer multiplayer with no game server of your own. Licence: MIT. https://github.com/dmotz/trystero — `npm install trystero`
- **vite-plugin-singlefile** — Packs the built game into one HTML file that is easy to share or upload. Licence: MIT. https://github.com/richardtallent/vite-plugin-singlefile — `npm install vite-plugin-singlefile --save-dev`

List: https://allinonedevtools.pages.dev/github?cat=webgames (first shared by 路遥, @JamesDa55049936, on X).
