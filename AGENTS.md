# agents

- Game rules belong in `src/game/simulation/systems/`. Phaser scenes draw state and forward input; keep rule changes out of them.
- `npm test` typechecks, then runs the rules in Node. Add a test there for any rule bug you fix.
- `assets/kenney/` holds only the Kenney images `src/phaser/assets.ts` imports. Add a file from the upstream pack when you import it; don't edit the images.
- Egg and break limits live in `src/game/simulation/rules.ts`.
