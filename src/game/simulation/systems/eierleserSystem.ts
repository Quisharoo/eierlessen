import type { EierleserState, FlyingThrowEgg, ThrowParticle } from '../state';
import { MAX_BROKEN, TOTAL_EGGS } from '../rules.ts';

const TOTAL_TIME = 50;
const THROW_Y = 0.8;
const TARGET_Y = 0.22;

export function createEierleserState(): EierleserState {
  return {
    mode: 'eierleser',
    status: 'menu',
    totalEggs: TOTAL_EGGS,
    maxBroken: MAX_BROKEN,
    eggsCompleted: 0,
    eggsBroken: 0,
    score: 0,
    timeRemaining: TOTAL_TIME,
    currentEggX: 0.5,
    currentEggY: THROW_Y,
    eggReady: true,
    isDragging: false,
    dragStartX: 0.5,
    dragStartY: THROW_Y,
    dragCurrentX: 0.5,
    dragCurrentY: THROW_Y,
    catcherX: 0.5,
    catcherPhase: 0,
    catcherWindow: 0.08,
    streak: 0,
    bestStreak: 0,
    callout: 'Drag for a medium arc into the catcher halo.',
    aimQuality: '',
    nextEggDelay: 0,
    targetGlow: 0,
    shake: 0,
    impactFlash: 0,
    impactType: null,
    flyingEggs: [],
    particles: [],
    nextEggId: 1,
  };
}

export function resetEierleserState(state: EierleserState) {
  Object.assign(state, createEierleserState(), { status: 'playing' as const });
}

export function pauseEierleserState(state: EierleserState) {
  if (state.status !== 'playing') return;
  state.status = 'paused';
  state.isDragging = false;
}

export function resumeEierleserState(state: EierleserState) {
  if (state.status === 'paused') state.status = 'playing';
}

export function beginEierleserDrag(state: EierleserState, xNorm: number, yNorm: number) {
  if (state.status !== 'playing' || !state.eggReady) return false;
  const dist = Math.hypot(xNorm - state.currentEggX, yNorm - state.currentEggY);
  if (dist > 0.08) return false;
  state.isDragging = true;
  state.dragStartX = xNorm;
  state.dragStartY = yNorm;
  state.dragCurrentX = xNorm;
  state.dragCurrentY = yNorm;
  return true;
}

export function updateEierleserDrag(state: EierleserState, xNorm: number, yNorm: number) {
  if (!state.isDragging) return;
  state.dragCurrentX = xNorm;
  state.dragCurrentY = yNorm;
}

export function releaseEierleserDrag(state: EierleserState) {
  if (!state.isDragging) return;
  state.isDragging = false;
  if (!state.eggReady) return;

  const dx = state.dragCurrentX - state.dragStartX;
  const dy = state.dragCurrentY - state.dragStartY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.04) {
    state.callout = 'Longer pull. Give the egg a real arc.';
    return;
  }

  const targetX = state.currentEggX + dx * 2.45;
  const upward = dy < -0.03;
  const laneError = Math.abs(targetX - state.catcherX);
  const power = Math.min(1, dist / 0.34);

  let rating: FlyingThrowEgg['rating'] = 'bad';
  if (upward && laneError < 0.045 && power >= 0.22 && power <= 0.82) rating = 'perfect';
  else if (upward && laneError < 0.075 && power >= 0.14 && power <= 0.92) rating = 'great';
  else if (upward && laneError < 0.115 && power >= 0.08 && power <= 1) rating = 'ok';

  state.aimQuality =
    rating === 'perfect' ? 'Perfect throw' :
    rating === 'great' ? 'Great throw' :
    rating === 'ok' ? 'Messy but catchable' :
    !upward ? 'Throw upward' :
    power > 0.82 ? 'Too much power' : 'Aim tighter';

  state.callout = state.aimQuality;
  state.eggReady = false;
  state.flyingEggs.push({
    id: state.nextEggId++,
    progress: 0,
    startX: state.currentEggX,
    startY: state.currentEggY,
    targetX: clamp(targetX, 0.18, 0.82),
    targetY: TARGET_Y,
    rating,
    resolved: false,
  });
}

export function updateEierleserState(state: EierleserState, dtMs: number) {
  if (state.status !== 'playing') return;

  const dt = dtMs / 1000;
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  state.catcherPhase += dt;
  state.catcherX = clamp(0.5 + Math.sin(state.catcherPhase * 0.82) * 0.15 + Math.sin(state.catcherPhase * 1.64) * 0.025, 0.26, 0.74);

  for (const egg of state.flyingEggs) {
    egg.progress += dt * 1.7;
    if (egg.progress >= 1 && !egg.resolved) {
      egg.resolved = true;
      if (egg.rating === 'bad') {
        state.eggsBroken += 1;
        state.streak = 0;
        state.shake = 0.34;
        state.impactFlash = 0.42;
        state.impactType = 'break';
        state.callout = state.aimQuality;
        spawnThrowParticles(state.particles, egg.targetX, egg.targetY, 10, 0xf0a25f, true);
      } else {
        state.eggsCompleted += 1;
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        state.targetGlow = 0.42;
        state.shake = 0.14;
        state.impactFlash = 0.3;
        state.impactType = 'catch';
        state.score += egg.rating === 'perfect' ? 3 : egg.rating === 'great' ? 2 : 1;
        state.callout = `${state.aimQuality}${state.streak > 1 ? ` · streak x${state.streak}` : ''}`;
        spawnThrowParticles(state.particles, egg.targetX, egg.targetY, 8, 0xb9f271, false);
      }
      state.nextEggDelay = egg.rating === 'perfect' ? 0.2 : 0.32;
    }
  }
  state.flyingEggs = state.flyingEggs.filter(egg => !egg.resolved);

  if (!state.eggReady && state.flyingEggs.length === 0) {
    state.nextEggDelay -= dt;
    if (state.nextEggDelay <= 0) {
      state.eggReady = state.eggsCompleted + state.eggsBroken < state.totalEggs;
    }
  }

  for (const particle of state.particles) {
    particle.xNorm += particle.vx * dt;
    particle.yNorm += particle.vy * dt;
    particle.vy += 0.7 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter(particle => particle.life > 0);

  if (state.targetGlow > 0) state.targetGlow -= dt;
  if (state.shake > 0) state.shake -= dt * 2.4;
  if (state.impactFlash > 0) state.impactFlash -= dt;
  if (state.impactFlash <= 0) state.impactType = null;

  if (state.eggsBroken > state.maxBroken) {
    state.status = 'lost';
  } else if (state.eggsCompleted >= state.totalEggs) {
    state.status = 'won';
  } else if (state.timeRemaining <= 0) {
    state.status = state.eggsCompleted >= state.totalEggs - state.maxBroken ? 'won' : 'lost';
  }
}

export function getEierleserAimPreview(state: EierleserState) {
  if (!state.eggReady || !state.isDragging) return null;
  const dx = state.dragCurrentX - state.dragStartX;
  const dy = state.dragCurrentY - state.dragStartY;
  const targetX = clamp(state.currentEggX + dx * 2.45, 0.14, 0.86);
  const upward = dy < -0.03;
  const laneError = Math.abs(targetX - state.catcherX);
  const power = Math.min(1, Math.hypot(dx, dy) / 0.34);
  let rating: FlyingThrowEgg['rating'] = 'bad';
  if (upward && laneError < 0.045 && power >= 0.22 && power <= 0.82) rating = 'perfect';
  else if (upward && laneError < 0.075 && power >= 0.14 && power <= 0.92) rating = 'great';
  else if (upward && laneError < 0.115 && power >= 0.08 && power <= 1) rating = 'ok';
  return { targetX, targetY: TARGET_Y, rating };
}

function spawnThrowParticles(
  particles: ThrowParticle[],
  xNorm: number,
  yNorm: number,
  count: number,
  color: number,
  explode: boolean
) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      xNorm,
      yNorm,
      vx: (Math.random() - 0.5) * (explode ? 0.34 : 0.22),
      vy: explode ? (Math.random() - 0.6) * 0.28 : -Math.random() * 0.3 - 0.08,
      life: explode ? 0.58 : 0.5,
      color,
    });
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
