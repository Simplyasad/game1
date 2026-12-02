# Echoes of the Lost Isles

A stylized third-person browser adventure built with Three.js, TypeScript, Vite and procedural geometry and audio. Explore five islands, restore their beacons and uncover the story of the lost civilization.

## Start

Requires Node.js 20.19+.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (normally [http://localhost:5173/](http://localhost:5173/)). For a production build, run `npm run build`, then `npm run preview`.

The development server started for this session is at [http://127.0.0.1:5173/](http://127.0.0.1:5173/).

## GitHub Pages

Pushing the `main` branch runs [the Pages deployment workflow](.github/workflows/pages.yml). In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. Vite sets the correct repository subpath during that workflow; local development continues to use `/`.

## Controls

| Action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move | WASD or arrows | Left stick |
| Orbit camera | Mouse after clicking game, or drag | Right stick |
| Jump / double jump | Space | A |
| Sprint | Shift | Left bumper |
| Interact | E | X |
| Ability | F | Y |
| Journal / map / inventory | Q / M / I | Keyboard |
| Pause | Escape | Start |
| Zoom | Mouse wheel | Settings |

The camera, audio, graphics quality and reduced motion options are in Settings. Click the game view to capture the mouse; Escape releases it and opens Pause.

## Journey

Begin by speaking with Captain Finn in Driftwood Bay. The quest card and compass point toward the next objective. Collect items by walking near them; press **E** when an interaction prompt appears. Restoring beacons opens the next island. The world map also lets you return to unlocked islands.

After the Forest, Hollow and Peak beacons, double jump, Lumi Light and gliding become available. The Forgotten Sanctuary requires using those abilities near its three trial runes. Complete the Great Beacon to see the ending, then continue exploring.

Skyreach Peaks has a raised route to the wind shrine. Emerald Wilds has an optional canopy path with a gemstone that becomes easier to reach after unlocking double jump.

On Driftwood Bay, speak with Mira for a side quest and a cosmetic scarf shop. Treasure chests, journal pages, gemstones and coins reward exploration.

Progress saves automatically to browser localStorage. **Continue** resumes a save; **New game** starts over in the same save slot.

## Files

- `src/main.ts`: game loop, movement, camera, quests, audio and UI
- `src/world.ts`: procedural islands, terrain, characters and interactables
- `src/state.ts`: quest content, state model and save/load
- `src/style.css`: menus and HUD
- `DEVELOPMENT_PLAN.md`: implementation status
- `TESTING_REPORT.md`: verified behavior and remaining limits
