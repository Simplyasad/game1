# The Last Lens

A three-chamber 3D light-routing puzzle set in a midnight observatory. Turn the glass lenses until the beam reaches each star crystal, then restore all three constellations.

## Play

From the repository root, run `npm install` and `npm run dev`, then open `/last-lens/` at the local Vite address. The existing GitHub Pages workflow publishes it at `/game1/last-lens/`.

- Click a 3D lens or its instrument-panel button to rotate it.
- Press 1–4 to rotate lenses with the keyboard.
- Drag the scene to orbit and scroll to zoom.
- Use Undo, Reset, or Hint in the instrument panel; Z, R, and H are keyboard shortcuts.
- Press Escape to pause. The sound button mutes the synthesized audio.

## Assets and implementation

This game reuses **Lumi** (`makeLumi`) and the **crystal cluster** (`crystalCluster`) from the original project's `src/world.ts`. Their geometry and materials are generated in code; the receiver's materials are recolored for this observatory. The room, lenses, beams, sky, UI art, and audio are also created in code. No external models, textures, audio packs, or new dependencies are required.

`rules.js` holds the puzzle model separately from Three.js. `rules.test.mjs` verifies each chamber is solvable, has a unique solution, and increases in minimum turn count from 1 to 2 to 4. Run it with `node last-lens/rules.test.mjs` from the repository root.
