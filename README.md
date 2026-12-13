# eierlessen

A mobile-first browser game based on Eierlesen, the Easter Monday egg race in Kiebingen, Germany.

## use

Play it at [eierlesen-game.vercel.app](https://eierlesen-game.vercel.app/). To run it locally, use Node 22.16 or later:

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production build, run `npm run build`, then `npm run preview`. [vercel.json](vercel.json) serves the built `dist/` folder.

In the real event, 96 eggs lie along the village street. One team collects and throws them to a catcher while a runner covers a long course. The game is a playful adaptation, not a simulation. Pick one of three roles:

- **Läufer (runner):** tap or press space to jump, swipe down or press the down arrow to duck. Finish before the egg team.
- **Eierleser (collector):** drag from the egg and release to throw it into the moving basket.
- **Fänger (catcher):** move the basket left and right to catch falling eggs.

Each run has 96 eggs and a countdown. The egg roles lose if more than 12 eggs break. Both limits live in `src/game/simulation/rules.ts`.

## how it works

Game rules live in plain TypeScript systems under `src/game/simulation/systems/`, one per role. Each system owns a state object and the functions that change it. The Phaser scenes in `src/phaser/scenes/` draw that state and pass input and frame time to the system. Phaser never decides an outcome, so the rules run in Node without a browser.

Sprites are from Kenney's New Platformer Pack (CC0). Only the images `src/phaser/assets.ts` imports are checked in, under `assets/kenney/`, with the pack's license.

## develop

```sh
npm test
```

This typechecks the project, then runs the rules of all three roles in Node without a browser. CI runs it and the build on every pull request.

## license

MIT, see [LICENSE](LICENSE). The Kenney assets are CC0, see [their license](assets/kenney/new-platformer-pack/License.txt).
