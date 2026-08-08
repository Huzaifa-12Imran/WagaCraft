# 🧱 WagaCraft

A browser-based, first-person voxel sandbox game inspired by *Minecraft* — built entirely with **Three.js** and **Vite**, no external art assets, no backend, and no build-time textures. Everything you see (terrain, blocks, sky, and even the player's arm skin) is generated procedurally at runtime.

Play it by walking around an infinite, chunk-streamed world, breaking and placing blocks, and exploring biomes that shift from beaches to grassy plains to snowy peaks.

---

## ✨ Features

- **Infinite procedural terrain** — Chunk-based world generation using layered noise for rolling hills, oceans, beaches, and mountains, streamed in around the player as they move.
- **Block building & breaking** — Raycast-based targeting with left-click to break and right-click to place, plus a classic 8-slot hotbar (scroll wheel or number keys `1–8` to switch).
- **10 block types** — Grass, Dirt, Stone, Sand, Wood, Leaves, Water, Snow, and Coal, each with a procedurally painted texture (no image files — textures are drawn to a canvas atlas at load time).
- **Procedural trees & biomes** — Moisture and height noise drive where trees, sand, snowcaps, and water spawn.
- **First-person player model** — An animated arm/hand that swings when you mine or place blocks, with subtle head-bob while walking.
- **Dynamic sky** — A gradient sky dome, sun, hemisphere lighting, and lightweight drifting clouds.
- **Swimming & physics** — AABB collision detection, gravity, jumping, sprinting, and water buoyancy/swimming behavior.
- **Adaptive performance system** — Automatically detects device capability (CPU cores, memory, pixel ratio, mobile vs. desktop) and selects a **Low / Medium / High** quality tier, adjusting render distance, shadows, pixel ratio, and fog accordingly. It also monitors live FPS in the first few seconds and auto-downgrades quality if performance is too low.
- **Options menu** — In-game overlay to tweak FOV, render distance, and quality preset on the fly.
- **Pointer-lock FPS controls** — WASD to move, mouse to look, Space to jump, Shift to sprint.

## 🎮 Controls

| Input | Action |
|---|---|
| `W A S D` / Arrow keys | Move |
| Mouse | Look around |
| `Space` | Jump / swim up |
| `Shift` | Sprint |
| Left Click | Break block |
| Right Click | Place block |
| Scroll Wheel / `1`–`8` | Select hotbar slot |
| Click canvas | Lock pointer (enter game) |

## 🛠️ Tech Stack

- [Three.js](https://threejs.org/) — 3D rendering (WebGL)
- [Vite](https://vitejs.dev/) — Dev server & build tooling
- Vanilla JavaScript (ES modules) — no framework, no external state library

## 📂 Project Structure

```
├── index.html        # Entry HTML shell
├── scene.js           # Main game loop, player physics, input, chunk streaming
├── worldgen.js         # Procedural terrain & tree generation (noise-based)
├── chunkMesh.js         # Converts chunk block data into optimized Three.js geometry
├── textures.js         # Procedural block texture atlas generator
├── sky.js              # Sky dome, sun, hemisphere light, clouds
├── playerModel.js        # First-person arm model & animation
├── hud.js              # UI overlay: hotbar, menus, options panel
├── performance.js        # Device capability detection & quality presets
└── settings.js          # Shared runtime settings (FOV, render distance, quality)
```

## 🚀 Setup

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually `http://localhost:5173`) in your browser.

## 📦 Build

```bash
npm run build
npm run preview   # preview the production build locally
```

## 🗺️ Roadmap Ideas

- Inventory system beyond the hotbar
- Save/load world state
- Mob spawning
- Crafting


