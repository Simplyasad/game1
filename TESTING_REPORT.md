# Testing report

## Verified on 2 December 2026

- `npm run build` passes TypeScript checking and produces a Vite production bundle.
- The game opened at `http://127.0.0.1:5173/` in the in-app browser. The title screen and Driftwood Bay rendered.
- Keyboard movement reached Captain Finn. **E** opened his dialogue; continuing advanced the quest to driftwood collection.
- The journal, map and inventory opened and displayed the current quest and saved item counts.
- Reloading the browser exposed **Continue** and restored the quest stage and collected driftwood.
- Browser console showed no errors during the opening-island smoke test.
- A procedural world construction check built all five islands and confirmed a beacon and critical objective on each: 42, 34, 38, 31 and 30 interactable entities respectively.
- The camera was visually rechecked after excluding small interactables from obstruction tests.

## Not yet verified end to end

- A manual playthrough from the first collectible through the Great Beacon has not been completed in the browser. The later quest stages, ability trials, return travel and ending are implemented but need a full playtest.
- The raised platform routes in Emerald Wilds and Skyreach Peaks have not been manually playtested.
- Gamepad input is implemented but has not been tested with a connected controller.
- A 60 FPS target has not been measured on a Mac GPU. The production build reports a bundle-size warning because Three.js and the game share one chunk.

## Scope limits

- Island traversal uses beacon-linked travel and the world map rather than sailing a controlled boat across a continuous ocean.
- The islands use compact procedural locations and short questlines; the requested 30–60 minute playtime is not yet measured or guaranteed.
- Environmental interactions cover rotating statues, mirrors, switches, wind mechanisms and three ability trials. Moving platforms, timed doors, symbol matching and a full light-ray simulation are not implemented.
- Audio is generated with Web Audio oscillators. It includes music cues and action sounds, but no dedicated ocean, rain or wind soundscape.
- The day cycle, clouds, particles and animated water are present. Rain, waterfalls, wildlife and distinct cinematic beacon camera sequences remain future polish work.
- The menu and HUD support keyboard and mouse. Gamepad navigation through all menus is not yet implemented.
