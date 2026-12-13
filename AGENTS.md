# agents

- Game rules belong in `src/game/simulation/systems/`. Phaser scenes draw state and forward input; keep rule changes out of them.
- `npm test` runs the rules in Node. Add a test there for any rule bug you fix.
- `public/classic.html` is the original game, kept as is.
- Don't edit `assets/kenney/`: it is the upstream asset pack.
