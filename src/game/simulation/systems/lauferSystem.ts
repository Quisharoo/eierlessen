import type { LauferState, RunnerObstacle, RunnerParticle } from '../state';
import { MAX_BROKEN, TOTAL_EGGS } from '../rules.ts';

const TRACK_LENGTH = 6300;
const BASE_SPEED = 3;
const OBSTACLE_INTERVAL_MS = 1180;
const PLAYER_X = 0.22;
const PLAYER_WIDTH = 0.065;

export function createLauferState(): LauferState {
  return {
    mode: 'laufer',
    status: 'menu',
    totalEggs: TOTAL_EGGS,
    maxBroken: MAX_BROKEN,
    eggsCompleted: 0,
    eggsBroken: 0,
    score: 0,
    timeRemaining: 55,
    distance: 0,
    trackLength: TRACK_LENGTH,
    speed: BASE_SPEED,
    momentum: 1,
    playerY: 0,
    playerVY: 0,
    jumping: false,
    ducking: false,
    duckTimer: 0,
    hitCooldown: 0,
    dodgeCombo: 0,
    bestCombo: 0,
    boostTimer: 0,
    callout: 'Jump the hay bales. Duck the banners.',
    upcomingCue: '',
    nextObstacleMs: 900,
    obstacles: [],
    particles: [],
    cloudOffset: 0,
    shake: 0,
    lastAction: null,
    lastActionAge: 999,
    nextObstacleId: 1,
  };
}

export function resetLauferState(state: LauferState) {
  Object.assign(state, createLauferState(), { status: 'playing' as const });
}

export function pauseLauferState(state: LauferState) {
  if (state.status === 'playing') state.status = 'paused';
}

export function resumeLauferState(state: LauferState) {
  if (state.status === 'paused') state.status = 'playing';
}

export function triggerLauferJump(state: LauferState) {
  if (state.status !== 'playing' || state.jumping || state.ducking) return;
  state.jumping = true;
  state.playerVY = -2.3;
  state.lastAction = 'jump';
  state.lastActionAge = 0;
}

export function triggerLauferDuck(state: LauferState) {
  if (state.status !== 'playing' || state.jumping) return;
  state.ducking = true;
  state.duckTimer = 0.42;
  state.lastAction = 'duck';
  state.lastActionAge = 0;
}

export function updateLauferState(state: LauferState, dtMs: number) {
  if (state.status !== 'playing') return;

  const dt = dtMs / 1000;
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  state.lastActionAge += dtMs;

  if (state.timeRemaining <= 0) {
    state.status = state.distance >= state.trackLength ? 'won' : 'lost';
    return;
  }

  if (state.jumping) {
    state.playerVY += 5.9 * dt;
    state.playerY += state.playerVY * dt;
    if (state.playerY >= 0) {
      state.playerY = 0;
      state.playerVY = 0;
      state.jumping = false;
    }
  }

  if (state.ducking) {
    state.duckTimer -= dt;
    if (state.duckTimer <= 0) state.ducking = false;
  }

  if (state.hitCooldown > 0) state.hitCooldown -= dt;
  if (state.boostTimer > 0) state.boostTimer -= dt;
  if (state.shake > 0) state.shake -= dt * 2.4;

  const targetSpeed = BASE_SPEED * state.momentum * (state.boostTimer > 0 ? 1.18 : 1);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 6);
  state.distance = Math.min(state.trackLength, state.distance + state.speed * dt * 60);
  state.cloudOffset -= state.speed * dt * 0.12;

  state.nextObstacleMs -= dtMs;
  if (state.nextObstacleMs <= 0) {
    spawnObstaclePattern(state);
  }

  const scrollSpeed = 0.43 * state.speed;
  for (const obstacle of state.obstacles) {
    obstacle.xNorm -= scrollSpeed * dt;
  }

  const playerRight = PLAYER_X + PLAYER_WIDTH;
  for (const obstacle of state.obstacles) {
    if (obstacle.passed) continue;
    if (obstacle.xNorm < PLAYER_X - 0.12) {
      obstacle.passed = true;
      continue;
    }
    if (obstacle.xNorm > playerRight + 0.04) continue;

    const overlaps = playerRight > obstacle.xNorm && PLAYER_X < obstacle.xNorm + obstacle.widthNorm;
    if (!overlaps) continue;

    const lowCollision = obstacle.type === 'low' && !state.jumping && state.playerY >= -0.02;
    const highCollision = obstacle.type === 'high' && !state.ducking && state.playerY > -0.05;
    if (lowCollision || highCollision) {
      registerRunnerHit(state);
      obstacle.passed = true;
    }
  }

  for (const obstacle of state.obstacles) {
    if (obstacle.judged || obstacle.xNorm > PLAYER_X - 0.02) continue;
    obstacle.judged = true;
    const actionIsFresh = state.lastActionAge < 720;
    const perfectLow = obstacle.type === 'low' && actionIsFresh && state.lastAction === 'jump' && state.playerY < -0.14;
    const perfectHigh = obstacle.type === 'high' && actionIsFresh && state.lastAction === 'duck' && state.ducking;
    if (perfectLow || perfectHigh) {
      state.dodgeCombo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.dodgeCombo);
      state.boostTimer = 1.1;
      state.momentum = Math.min(1.16, state.momentum + 0.05);
      state.score += 12 + state.dodgeCombo * 4;
      state.callout = `Perfect dodge x${state.dodgeCombo}`;
      spawnRunnerParticles(state.particles, PLAYER_X + 0.02, 0.69, 5, 0xfff59d);
    } else if (!obstacle.passed) {
      state.dodgeCombo = 0;
    }
  }

  state.obstacles = state.obstacles.filter(obstacle => obstacle.xNorm > -0.24);

  const nextObstacle = state.obstacles.find(obstacle => !obstacle.passed && obstacle.xNorm > PLAYER_X - 0.05);
  if (nextObstacle && nextObstacle.xNorm < PLAYER_X + 0.28) {
    state.upcomingCue = nextObstacle.type === 'low' ? 'Jump the hay bale' : 'Duck the banner';
    state.callout = state.upcomingCue;
  } else if (state.timeRemaining <= 6) {
    state.callout = 'Push for the line.';
    state.upcomingCue = '';
  } else if (state.dodgeCombo > 1) {
    state.callout = `Rhythm found. Combo x${state.dodgeCombo}.`;
    state.upcomingCue = '';
  } else {
    state.callout = 'Jump the hay bales. Duck the banners.';
    state.upcomingCue = '';
  }

  const progress = 1 - state.timeRemaining / 55;
  state.eggsCompleted = Math.min(state.totalEggs, Math.floor(progress * state.totalEggs));

  for (const particle of state.particles) {
    particle.xNorm += particle.vx * dt;
    particle.yNorm += particle.vy * dt;
    particle.vy += 0.7 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter(particle => particle.life > 0);

  if (state.distance >= state.trackLength) {
    state.status = 'won';
  }
}

function spawnObstaclePattern(state: LauferState) {
  const firstType = Math.random() > 0.5 ? 'high' : 'low';
  const firstWidth = 0.085 + Math.random() * 0.03;
  state.obstacles.push(createObstacle(state, 1.08, firstType, firstWidth));
  if (Math.random() < 0.28) {
    const secondType = firstType === 'high' ? 'low' : 'high';
    const secondX = 1.08 + firstWidth + 0.13 + Math.random() * 0.04;
    state.obstacles.push(createObstacle(state, secondX, secondType, 0.08 + Math.random() * 0.025));
  }
  state.nextObstacleMs = OBSTACLE_INTERVAL_MS * (0.7 + Math.random() * 0.6);
}

function createObstacle(
  state: LauferState,
  xNorm: number,
  type: RunnerObstacle['type'],
  widthNorm: number
): RunnerObstacle {
  return {
    id: state.nextObstacleId++,
    type,
    xNorm,
    widthNorm,
    passed: false,
    judged: false,
  };
}

function registerRunnerHit(state: LauferState) {
  if (state.hitCooldown > 0) return;
  state.momentum = Math.max(0.5, state.momentum - 0.15);
  state.hitCooldown = 0.8;
  state.shake = 0.35;
  state.dodgeCombo = 0;
  state.eggsBroken = Math.min(state.maxBroken, state.eggsBroken + 1);
  state.callout = 'Clipped. Reset and find the next rhythm.';
  spawnRunnerParticles(state.particles, PLAYER_X + 0.03, 0.68, 6, 0xf4c95d);
}

function spawnRunnerParticles(
  particles: RunnerParticle[],
  xNorm: number,
  yNorm: number,
  count: number,
  color: number
) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      xNorm,
      yNorm,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -Math.random() * 0.34 - 0.08,
      life: 0.46,
      color,
    });
  }
}
