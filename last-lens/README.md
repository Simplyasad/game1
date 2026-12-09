# The Last Lens

A nine-chamber 3D observatory adventure in three acts. Explore the room as a small keeper of light, collect shards, turn lenses, open shutters, use a color prism, avoid patrolling shadows, and reach each awakened star crystal. Each chamber adds another mechanic or a longer route. Progress is saved between chambers.

## Play

From the repository root, run `npm install` and `npm run dev`, then open `/last-lens/` at the local Vite address. The GitHub Pages workflow publishes it at `/game1/last-lens/`.

- WASD or arrow keys: move. Hold Shift to sprint.
- E or Enter: turn the nearest lens or color prism. Click a nearby 3D lens or its instrument panel button as an alternative.
- Space: Lumi's pulse stuns nearby shadows. It recharges in six seconds.
- Drag the scene to orbit and scroll to zoom.
- Z: undo a lens turn; R: reset lens turns; H: hint; Escape: pause.
- Touch screens have movement, interact, and pulse buttons.

The beam must charge the crystal. Then walk to the crystal to finish the chamber. Shards release some shutters; pressure plates hold others open while you stand on them. Three shadow hits make you retry the current chamber. The sound button mutes the synthesized audio.

## Assets and implementation

The game reuses **Lumi** (`makeLumi`) and the **crystal cluster** (`crystalCluster`) from `src/world.ts`. Their geometry and materials are generated in code. The room, lenses, beams, sky, UI art, and audio are also created in code. No external assets or additional dependencies are required.

`adventure-rules.js` contains the nine chamber layouts and the optical solver. Run `node --test last-lens/adventure-rules.test.mjs` to verify their routes and gating. Run `npm run build` to build the complete game collection.
