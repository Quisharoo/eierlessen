import type { CatchParticle, FallingEgg, FangerState } from '../state';
import { MAX_BROKEN, TOTAL_EGGS } from '../rules.ts';

const LANES = [0.14, 0.3, 0.5, 0.7, 0.86];
const PATTERNS = [
  [2],
  [1, 3],
  [3, 1],
  [0, 2, 4],
  [4, 2, 0],
  [1, 2, 3],
  [3, 2, 1, 2],
  [2, 1, 2, 3],
];

export function createFangerState(): FangerState {
  return {
    mode: 'fanger',
    status: 'menu',
    totalEggs: TOTAL_EGGS,
    maxBroken: MAX_BROKEN,
    eggsCompleted: 0,
    eggsBroken: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    timeRemaining: 52,
    totalLaunched: 0,
    basketX: 0.5,
    targetX: 0.5,
    basketWidth: 0.16,
    callout: 'Slide under the shadow, then hold.',
    nextEggTimerMs: 700,
    patternQueue: [],
    eggs: [],
    particles: [],
    catchFlash: 0,
    shake: 0,
    nextEggId: 1,
  };
}

export function resetFangerState(state: FangerState) {
  Object.assign(state, createFangerState(), { status: 'playing' as const });
}

export function pauseFangerState(state: FangerState) {
  if (state.status === 'playing') state.status = 'paused';
}

export function resumeFangerState(state: FangerState) {
  if (state.status === 'paused') state.status = 'playing';
}

export function setFangerTarget(state: FangerState, targetX: number) {
  state.targetX = clamp(targetX, 0.1, 0.9);
}

export function updateFangerState(state: FangerState, dtMs: number) {
  if (state.status !== 'playing') return;

  const dt = dtMs / 1000;
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  if (state.timeRemaining <= 0) {
    state.status = state.eggsCompleted >= state.totalEggs - state.maxBroken ? 'won' : 'lost';
    return;
  }

  const comboBonus = Math.min(0.06, state.combo * 0.01);
  const targetWidth = 0.16 + comboBonus;
  state.basketWidth += (targetWidth - state.basketWidth) * Math.min(1, dt * 8);
  state.basketX += (state.targetX - state.basketX) * Math.min(1, dt * 11);

  if (state.totalLaunched < state.totalEggs) {
    state.nextEggTimerMs -= dtMs;
    if (state.nextEggTimerMs <= 0) {
      if (state.patternQueue.length === 0) state.patternQueue = nextPattern();
      const laneIndex = state.patternQueue.shift() ?? 2;
      const progress = state.totalLaunched / state.totalEggs;
      const interval = 920 * (1 - progress * 0.18);
      state.eggs.push({
        id: state.nextEggId++,
        laneIndex,
        xNorm: LANES[laneIndex],
        yNorm: -0.06,
        vx: (Math.random() - 0.5) * 0.025,
        vy: 0.42 + Math.random() * 0.08,
        rotation: Math.random() * Math.PI,
        resolved: false,
      });
      state.totalLaunched += 1;
      state.nextEggTimerMs = state.patternQueue.length > 0 ? interval * 0.52 : interval * (0.85 + Math.random() * 0.18);
    }
  }

  for (const egg of state.eggs) {
    egg.yNorm += egg.vy * dt;
    egg.xNorm += egg.vx * dt;
    egg.rotation += dt * 3;
    if (!egg.resolved && egg.yNorm >= 0.84) {
      egg.resolved = true;
      const caught = Math.abs(egg.xNorm - state.basketX) <= state.basketWidth / 2;
      if (caught) {
        state.eggsCompleted += 1;
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.score += 10 + state.combo * 3;
        state.catchFlash = 0.24;
        state.shake = 0.1;
        state.callout = state.combo > 1 ? `Combo x${state.combo}. Keep the streak alive.` : 'Clean catch. Stay centered.';
        spawnParticles(state.particles, egg.xNorm, 0.84, 4, 0xe6f59d);
      } else {
        state.eggsBroken += 1;
        state.combo = 0;
        state.shake = 0.18;
        state.callout = 'Missed. Move earlier and trust the shadow.';
        spawnParticles(state.particles, egg.xNorm, 0.84, 6, 0xf4c95d);
      }
    }
  }

  state.eggs = state.eggs.filter(egg => egg.yNorm < 1.12);

  for (const particle of state.particles) {
    particle.xNorm += particle.vx * dt;
    particle.yNorm += particle.vy * dt;
    particle.vy += 0.6 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter(particle => particle.life > 0);

  if (state.catchFlash > 0) state.catchFlash -= dt;
  if (state.shake > 0) state.shake -= dt * 2.5;

  const nextEgg = state.eggs.find(egg => !egg.resolved);
  if (nextEgg) {
    const aligned = Math.abs(nextEgg.xNorm - state.basketX) <= state.basketWidth * 0.35;
    if (aligned) {
      state.callout = state.combo > 1 ? `Lined up. Combo x${state.combo}.` : 'You are lined up for the next catch.';
    } else if (state.combo === 0) {
      state.callout = 'Slide under the shadow, then hold.';
    }
  }

  if (state.eggsBroken > state.maxBroken) {
    state.status = 'lost';
  } else if (state.eggsCompleted + state.eggsBroken >= state.totalEggs) {
    state.status = state.eggsBroken <= state.maxBroken ? 'won' : 'lost';
  }
}

function nextPattern(): number[] {
  return [...PATTERNS[Math.floor(Math.random() * PATTERNS.length)]];
}

function spawnParticles(
  particles: CatchParticle[],
  xNorm: number,
  yNorm: number,
  count: number,
  color: number
) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      xNorm,
      yNorm,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -Math.random() * 0.22 - 0.06,
      life: 0.45,
      color,
    });
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
