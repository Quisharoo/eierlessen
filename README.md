# Eierlesen - Kiebingen

A mobile-first web game inspired by the traditional **Eierlesen** Easter Monday folk competition from **Kiebingen**, a village near Rottenburg am Neckar in Baden-Württemberg, Germany.

## What is Eierlesen?

Eierlesen is a centuries-old village tradition held every Easter Monday. Two sides race against each other:

- **96 eggs** are laid out in a row along the village street
- The **Läufer** (Runner) sprints a long course through the village
- The **Eierleser** (Egg Collector) picks up and throws each egg to the **Fänger** (Catcher)
- The egg team must collect all 96 eggs before the Läufer finishes the run

The event is tied to local year-groups (*Jahrgänge*) and draws large crowds as part of Kiebingen's Easter celebrations.

> This game is a **playful adaptation** inspired by the real tradition — not a literal simulation.

## Game Roles

### Läufer (Runner)
Sprint the course! Tap to jump over hay bales, swipe down to duck under banners. Beat the egg team's countdown.

### Eierleser (Egg Collector)
Throw 96 eggs to the Fänger. Drag and release to aim. Keep breaks under 12. Beat the runner's countdown.

### Fänger (Catcher)
Catch incoming eggs by moving your basket left and right. Don't let more than 12 break. Beat the runner's countdown.

## Shared Rules

- 96 total eggs
- Maximum 12 broken eggs (Eierleser & Fänger modes)
- Every mode races against an opponent countdown
- Local high scores saved via localStorage

## Play locally

Use Node 22.16+ and npm. Vite compiles the TypeScript entry point and serves the Phaser game.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. For a production preview, run `npm run build` then `npm run preview`. [The deployment config](vercel.json) serves `dist/`.

## Check the game rules

Run `npm test` without a browser. The test starts a throw, pauses the game and releases the pointer. The egg must still be there after resuming. Starting a fresh throw should spend exactly one egg.

## Credits

Inspired by the real Eierlesen tradition of Kiebingen, Germany. This is a respectful, playful tribute to a wonderful piece of Swabian folk culture.
