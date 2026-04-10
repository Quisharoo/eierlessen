export type GameMode = 'fanger' | 'laufer' | 'eierleser';
export type RunStatus = 'menu' | 'playing' | 'paused' | 'won' | 'lost';

export interface FallingEgg {
  id: number;
  laneIndex: number;
  xNorm: number;
  yNorm: number;
  vx: number;
  vy: number;
  rotation: number;
  resolved: boolean;
}

export interface CatchParticle {
  xNorm: number;
  yNorm: number;
  vx: number;
  vy: number;
  life: number;
  color: number;
}

export interface FangerState {
  mode: 'fanger';
  status: RunStatus;
  totalEggs: number;
  maxBroken: number;
  eggsCompleted: number;
  eggsBroken: number;
  combo: number;
  bestCombo: number;
  score: number;
  timeRemaining: number;
  totalLaunched: number;
  basketX: number;
  targetX: number;
  basketWidth: number;
  callout: string;
  nextEggTimerMs: number;
  patternQueue: number[];
  eggs: FallingEgg[];
  particles: CatchParticle[];
  catchFlash: number;
  shake: number;
  nextEggId: number;
}

export interface RunnerObstacle {
  id: number;
  type: 'low' | 'high';
  xNorm: number;
  widthNorm: number;
  passed: boolean;
  judged: boolean;
}

export interface RunnerParticle {
  xNorm: number;
  yNorm: number;
  vx: number;
  vy: number;
  life: number;
  color: number;
}

export interface LauferState {
  mode: 'laufer';
  status: RunStatus;
  totalEggs: number;
  maxBroken: number;
  eggsCompleted: number;
  eggsBroken: number;
  score: number;
  timeRemaining: number;
  distance: number;
  trackLength: number;
  speed: number;
  momentum: number;
  playerY: number;
  playerVY: number;
  jumping: boolean;
  ducking: boolean;
  duckTimer: number;
  hitCooldown: number;
  dodgeCombo: number;
  bestCombo: number;
  boostTimer: number;
  callout: string;
  upcomingCue: string;
  nextObstacleMs: number;
  obstacles: RunnerObstacle[];
  particles: RunnerParticle[];
  cloudOffset: number;
  shake: number;
  lastAction: 'jump' | 'duck' | null;
  lastActionAge: number;
  nextObstacleId: number;
}

export interface ThrowParticle {
  xNorm: number;
  yNorm: number;
  vx: number;
  vy: number;
  life: number;
  color: number;
}

export interface FlyingThrowEgg {
  id: number;
  progress: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  rating: 'perfect' | 'great' | 'ok' | 'bad';
  resolved: boolean;
}

export interface EierleserState {
  mode: 'eierleser';
  status: RunStatus;
  totalEggs: number;
  maxBroken: number;
  eggsCompleted: number;
  eggsBroken: number;
  score: number;
  timeRemaining: number;
  currentEggX: number;
  currentEggY: number;
  eggReady: boolean;
  isDragging: boolean;
  dragStartX: number;
  dragStartY: number;
  dragCurrentX: number;
  dragCurrentY: number;
  catcherX: number;
  catcherPhase: number;
  catcherWindow: number;
  streak: number;
  bestStreak: number;
  callout: string;
  aimQuality: string;
  nextEggDelay: number;
  targetGlow: number;
  shake: number;
  impactFlash: number;
  impactType: 'catch' | 'break' | null;
  flyingEggs: FlyingThrowEgg[];
  particles: ThrowParticle[];
  nextEggId: number;
}

export type GameRuntimeState = FangerState | LauferState | EierleserState;
