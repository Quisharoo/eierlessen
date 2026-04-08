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

## Local Development

```bash
# Any static file server works:
npx serve .
# or
python3 -m http.server 8000
# or just open index.html in a browser
```

No build step. No dependencies. Plain HTML/CSS/JS.

## Deploy to Vercel

### Option 1: GitHub + Vercel Dashboard
1. Push this repo to GitHub
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import the repository
4. Framework Preset: **Other**
5. Build Command: leave empty
6. Output Directory: `.`
7. Click **Deploy**

### Option 2: Vercel CLI
```bash
npm i -g vercel
vercel
# Follow prompts — no framework, no build command, output dir is "."
```

The site deploys as a static site with zero configuration.

## Tech Stack

- HTML5 Canvas
- Vanilla CSS (mobile-first)
- Vanilla JavaScript
- No frameworks, no build tools

## Credits

Inspired by the real Eierlesen tradition of Kiebingen, Germany. This is a respectful, playful tribute to a wonderful piece of Swabian folk culture.
