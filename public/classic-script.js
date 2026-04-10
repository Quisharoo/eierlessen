/* ==============================================
   EIERLESEN - Game Logic
   ============================================== */

// ---- CONFIGURATION ----
const CONFIG = {
  totalEggs: 96,
  maxBroken: 12,
  // Läufer
  laufer: {
    trackLength: 2000,       // virtual distance units
    baseSpeed: 3,
    sprintSpeed: 5,
    obstacleInterval: 1200,  // ms between obstacles
    opponentTime: 55,        // seconds the egg team takes
    jumpDuration: 500,
    duckDuration: 400,
  },
  // Eierleser
  eierleser: {
    throwZoneY: 0.75,        // fraction of canvas height where player throws from
    targetZoneY: 0.2,        // fraction where Fänger catches
    perfectAngle: { min: -35, max: -15 }, // degrees from horizontal
    perfectPower: { min: 0.4, max: 0.7 },
    opponentTime: 50,        // seconds the Läufer takes
    autoThrowInterval: 800,
  },
  // Fänger
  faenger: {
    basketWidth: 70,
    eggFallSpeed: 2.15,
    eggInterval: 920,        // ms between eggs
    opponentTime: 50,
    catchZoneY: 0.85,
  },
  // Timing
  countdownWarning: 10,      // seconds left to flash red
};

// ---- STATE ----
let currentRole = null;
let gameRunning = false;
let gamePaused = false;
let animFrame = null;
let canvas, ctx;
let gameState = {};
let soundEnabled = true;
let audioCtx = null;
let highScores = JSON.parse(localStorage.getItem('eierlesen_scores') || '{}');

// ---- SCREEN MANAGEMENT ----
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  if (id !== 'screen-game') {
    stopGame();
  }
}

function selectRole(role) {
  currentRole = role;
  startGame(role);
}

function setHudCallout(message, tone = 'info') {
  const callout = document.getElementById('hud-callout');
  if (!callout) return;
  callout.textContent = message;
  const toneStyles = {
    info: { bg: 'rgba(74,124,63,0.09)', fg: 'var(--green-deep)' },
    warning: { bg: 'rgba(245,212,66,0.22)', fg: 'var(--brown)' },
    danger: { bg: 'rgba(231,76,60,0.16)', fg: 'var(--red)' },
    success: { bg: 'rgba(76,175,80,0.16)', fg: 'var(--green-deep)' },
  };
  const style = toneStyles[tone] || toneStyles.info;
  callout.style.background = style.bg;
  callout.style.color = style.fg;
}

// ---- SOUND ----
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playTone(freq, duration, type = 'sine', volume = 0.15) {
  if (!soundEnabled || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch(e) {}
}

function sfx(name) {
  switch(name) {
    case 'throw': playTone(600, 0.1, 'sine'); break;
    case 'catch': playTone(800, 0.15, 'sine', 0.2); break;
    case 'break': playTone(200, 0.25, 'sawtooth', 0.1); break;
    case 'jump': playTone(500, 0.12, 'triangle'); break;
    case 'hit': playTone(150, 0.3, 'sawtooth', 0.12); break;
    case 'win': playTone(523, 0.15); setTimeout(() => playTone(659, 0.15), 150); setTimeout(() => playTone(784, 0.3), 300); break;
    case 'lose': playTone(300, 0.3, 'sawtooth', 0.1); setTimeout(() => playTone(200, 0.5, 'sawtooth', 0.1), 300); break;
    case 'tick': playTone(1000, 0.05, 'square', 0.05); break;
  }
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  document.getElementById('sound-icon').textContent = soundEnabled ? '\u{1F50A}' : '\u{1F507}';
}

// ---- CANVAS SETUP ----
function setupCanvas() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  resizeCanvas();
}

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

window.addEventListener('resize', () => {
  if (canvas) resizeCanvas();
});

// ---- GAME START ----
function startGame(role) {
  initAudio();
  setupCanvas();
  showScreen('screen-game');

  const roleLabels = { laufer: '\u{1F3C3} Laufer', eierleser: '\u{1F95A} Eierleser', faenger: '\u{1F9FA} Fanger' };
  document.getElementById('hud-role').textContent = roleLabels[role];

  gameRunning = true;
  gamePaused = false;
  document.getElementById('pause-overlay').classList.add('hidden');

  // Show instructions briefly
  const instructions = {
    laufer: 'Tap to jump \u00B7 Swipe down to duck \u00B7 Beat the egg team!',
    eierleser: 'Drag up to throw eggs \u00B7 Aim carefully \u00B7 Beat the runner!',
    faenger: 'Drag left/right to move basket \u00B7 Catch the eggs \u00B7 Beat the runner!',
  };
  const instrEl = document.getElementById('game-instructions');
  instrEl.textContent = instructions[role];
  instrEl.classList.remove('hidden');
  setTimeout(() => instrEl.classList.add('hidden'), 3500);
  setHudCallout('Race starts now.', 'info');

  switch(role) {
    case 'laufer': initLaufer(); break;
    case 'eierleser': initEierleser(); break;
    case 'faenger': initFaenger(); break;
  }

  gameLoop();
}

function stopGame() {
  gameRunning = false;
  if (animFrame) cancelAnimationFrame(animFrame);
  removeInputListeners();
}

function pauseGame() {
  if (!gameRunning) return;
  gamePaused = true;
  document.getElementById('pause-overlay').classList.remove('hidden');
}

function resumeGame() {
  gamePaused = false;
  document.getElementById('pause-overlay').classList.add('hidden');
  gameState.lastTime = performance.now();
  gameLoop();
}

function quitGame() {
  stopGame();
  showScreen('screen-roles');
}

// ---- GAME LOOP ----
function gameLoop() {
  if (!gameRunning || gamePaused) return;
  const now = performance.now();
  const dt = Math.min((now - (gameState.lastTime || now)) / 1000, 0.05);
  gameState.lastTime = now;
  gameState.elapsed += dt;

  // Update opponent countdown
  gameState.opponentElapsed += dt;
  const opponentFraction = Math.min(gameState.opponentElapsed / gameState.opponentTime, 1);

  // Countdown warning ticks
  const remaining = gameState.opponentTime - gameState.opponentElapsed;
  if (remaining <= CONFIG.countdownWarning && remaining > 0) {
    const sec = Math.ceil(remaining);
    if (sec !== gameState.lastTickSec) {
      gameState.lastTickSec = sec;
      sfx('tick');
    }
  }

  // Update HUD
  updateHUD(opponentFraction, remaining);

  // Update & render based on role
  switch(currentRole) {
    case 'laufer': updateLaufer(dt); renderLaufer(); break;
    case 'eierleser': updateEierleser(dt); renderEierleser(); break;
    case 'faenger': updateFaenger(dt); renderFaenger(); break;
  }

  // Check opponent timer expiry
  if (opponentFraction >= 1 && !gameState.finished) {
    endGame(false);
    return;
  }

  animFrame = requestAnimationFrame(gameLoop);
}

function updateHUD(opponentFraction, remaining) {
  const timerText = remaining > 0 ? remaining.toFixed(1) + 's' : '0.0s';
  document.getElementById('hud-timer').textContent = timerText;
  document.getElementById('hud-timer').style.color = remaining <= CONFIG.countdownWarning ? 'var(--red)' : 'var(--brown)';

  document.getElementById('hud-eggs').textContent = '\u{1F95A} ' + gameState.eggsCompleted + '/96';
  document.getElementById('hud-broken').textContent = '\u{1F4A5} ' + gameState.eggsBroken + '/' + CONFIG.maxBroken;
  document.getElementById('hud-broken').style.color = gameState.eggsBroken > CONFIG.maxBroken * 0.7 ? 'var(--red)' : 'var(--brown)';

  const opponentLabel = currentRole === 'laufer' ? 'Egg team' : 'Runner';
  document.getElementById('hud-opponent').textContent = opponentLabel + ': ' + (opponentFraction * 100).toFixed(0) + '%';

  // Progress bar = player progress
  let playerProgress = 0;
  if (currentRole === 'laufer') {
    playerProgress = gameState.distance / CONFIG.laufer.trackLength;
  } else {
    playerProgress = gameState.eggsCompleted / CONFIG.totalEggs;
  }
  document.getElementById('progress-bar').style.width = (playerProgress * 100) + '%';
  document.getElementById('opponent-bar').style.width = (opponentFraction * 100) + '%';

  let message = '';
  let tone = 'info';
  if (remaining <= 6) {
    message = 'Final seconds. Force the finish.';
    tone = 'danger';
  } else if (currentRole === 'laufer') {
    const speed = Math.round((gameState.momentum || 1) * 100);
    message = 'Sprint rhythm: ' + speed + '% momentum';
    tone = speed < 75 ? 'warning' : 'info';
  } else if (currentRole === 'eierleser') {
    message = gameState.eggsBroken > 7 ? 'Too many broken eggs. Throw cleaner arcs.' : 'Aim for the catcher halo. Smooth throws score.';
    tone = gameState.eggsBroken > 7 ? 'danger' : 'info';
  } else if (currentRole === 'faenger') {
    message = gameState.eggsBroken > 7 ? 'Stay centered. You can still save the run.' : 'Track the falling shadows, not just the egg sprite.';
    tone = gameState.eggsBroken > 7 ? 'warning' : 'info';
  }
  setHudCallout(message, tone);
}

// ---- END GAME ----
function endGame(won) {
  if (gameState.finished) return;
  gameState.finished = true;
  gameRunning = false;
  if (animFrame) cancelAnimationFrame(animFrame);
  removeInputListeners();

  sfx(won ? 'win' : 'lose');

  const time = gameState.elapsed.toFixed(1);
  const opponentRemaining = Math.max(0, gameState.opponentTime - gameState.opponentElapsed).toFixed(1);

  // Save high score
  const key = currentRole;
  if (won) {
    const prev = highScores[key];
    if (!prev || parseFloat(time) < parseFloat(prev)) {
      highScores[key] = time;
      localStorage.setItem('eierlesen_scores', JSON.stringify(highScores));
    }
  }

  // Populate end screen
  const roleLabels = { laufer: 'Laufer', eierleser: 'Eierleser', faenger: 'Fanger' };
  document.getElementById('end-result-icon').textContent = won ? '\u{1F3C6}' : '\u{1F4A5}';
  document.getElementById('end-title').textContent = won ? 'Gewonnen! / You Win!' : 'Verloren! / You Lose!';
  document.getElementById('end-title').style.color = won ? 'var(--green)' : 'var(--red)';

  let subtitle = '';
  if (!won) {
    if (gameState.eggsBroken > CONFIG.maxBroken) {
      subtitle = 'Too many broken eggs!';
    } else {
      subtitle = 'The opponent finished first!';
    }
  } else {
    subtitle = 'You beat the opponent!';
  }
  document.getElementById('end-subtitle').textContent = subtitle;

  document.getElementById('stat-role').textContent = roleLabels[currentRole];
  document.getElementById('stat-time').textContent = time + 's';
  document.getElementById('stat-eggs').textContent = gameState.eggsCompleted + ' / ' + CONFIG.totalEggs;
  document.getElementById('stat-broken').textContent = gameState.eggsBroken + ' / ' + CONFIG.maxBroken;
  document.getElementById('stat-opponent').textContent = opponentRemaining + 's remaining';

  const best = highScores[currentRole];
  if (best) {
    document.getElementById('stat-best-row').style.display = '';
    document.getElementById('stat-best').textContent = best + 's';
  } else {
    document.getElementById('stat-best-row').style.display = 'none';
  }

  showScreen('screen-end');
}

// ============================================
// LÄUFER MODE
// ============================================
let lauferInput = {};

function initLaufer() {
  const C = CONFIG.laufer;
  gameState = {
    elapsed: 0,
    opponentElapsed: 0,
    opponentTime: C.opponentTime + (Math.random() * 6 - 3), // slight variance
    eggsCompleted: 0,
    eggsBroken: 0,
    finished: false,
    lastTime: performance.now(),
    lastTickSec: -1,
    // Läufer specific
    distance: 0,
    speed: C.baseSpeed,
    playerY: 0,       // 0 = ground, >0 = jumping
    playerVY: 0,
    jumping: false,
    ducking: false,
    duckTimer: 0,
    jumpTimer: 0,
    obstacles: [],
    nextObstacle: 1000,
    groundObjects: [],
    hitCooldown: 0,
    momentum: 1,
    eggMarkers: [],   // decorative eggs along the course
    cloudX: 0,
    upcomingCue: '',
    shake: 0,
    dodgeCombo: 0,
    boostTimer: 0,
    lastAction: null,
    lastActionTime: 0,
    particles: [],
  };

  // Pregenerate decorative eggs along the course
  for (let i = 0; i < 20; i++) {
    gameState.eggMarkers.push({
      x: Math.random() * CONFIG.laufer.trackLength,
      side: Math.random() > 0.5 ? 1 : -1,
    });
  }

  // Simulate egg team progress for egg counter
  gameState.eggTeamInterval = setInterval(() => {
    if (gamePaused || gameState.finished) return;
    const progress = gameState.opponentElapsed / gameState.opponentTime;
    gameState.eggsCompleted = Math.min(CONFIG.totalEggs, Math.floor(progress * CONFIG.totalEggs));
  }, 200);

  lauferInput = { jumpPressed: false, duckPressed: false, touchStartY: 0 };
  addLauferListeners();
}

function addLauferListeners() {
  const onTouchStart = (e) => {
    e.preventDefault();
    lauferInput.touchStartY = e.touches[0].clientY;
    lauferInput.touchStartTime = performance.now();
  };
  const onTouchEnd = (e) => {
    e.preventDefault();
    const dy = lauferInput.touchStartY - (e.changedTouches[0]?.clientY || lauferInput.touchStartY);
    const dt = performance.now() - lauferInput.touchStartTime;
    if (dy > 30) {
      lauferInput.jumpPressed = true;
    } else if (dy < -30) {
      lauferInput.duckPressed = true;
    } else if (dt < 300) {
      // Quick tap = jump
      lauferInput.jumpPressed = true;
    }
  };
  const onKeyDown = (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') lauferInput.jumpPressed = true;
    if (e.code === 'ArrowDown') lauferInput.duckPressed = true;
  };
  const onMouseDown = (e) => {
    e.preventDefault();
    lauferInput.jumpPressed = true;
  };
  const onContextMenu = (e) => e.preventDefault();

  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('keydown', onKeyDown);

  gameState._listeners = [
    ['touchstart', onTouchStart, canvas],
    ['touchend', onTouchEnd, canvas],
    ['mousedown', onMouseDown, canvas],
    ['contextmenu', onContextMenu, canvas],
    ['keydown', onKeyDown, document],
  ];
}

function updateLaufer(dt) {
  const C = CONFIG.laufer;
  const s = gameState;

  // Handle jump
  if (lauferInput.jumpPressed && !s.jumping && !s.ducking) {
    s.jumping = true;
    s.playerVY = -12;
    s.jumpTimer = 0;
    s.lastAction = 'jump';
    s.lastActionTime = performance.now();
    sfx('jump');
  }
  lauferInput.jumpPressed = false;

  // Handle duck
  if (lauferInput.duckPressed && !s.jumping) {
    s.ducking = true;
    s.duckTimer = C.duckDuration / 1000;
    s.lastAction = 'duck';
    s.lastActionTime = performance.now();
  }
  lauferInput.duckPressed = false;

  // Jump physics
  if (s.jumping) {
    s.playerVY += 30 * dt;
    s.playerY += s.playerVY * dt * 60;
    if (s.playerY >= 0) {
      s.playerY = 0;
      s.playerVY = 0;
      s.jumping = false;
    }
  }

  // Duck timer
  if (s.ducking) {
    s.duckTimer -= dt;
    if (s.duckTimer <= 0) s.ducking = false;
  }

  // Hit cooldown
  if (s.hitCooldown > 0) s.hitCooldown -= dt;

  // Speed & distance
  s.speed = C.baseSpeed * s.momentum * (s.boostTimer > 0 ? 1.18 : 1);
  s.distance += s.speed * dt * 60;
  if (s.boostTimer > 0) s.boostTimer -= dt;

  // Generate obstacles
  s.nextObstacle -= dt * 1000;
  if (s.nextObstacle <= 0) {
    const firstType = Math.random() > 0.5 ? 'high' : 'low';
    const firstWidth = 40 + Math.random() * 20;
    s.obstacles.push({
      x: canvas.width + 50,
      type: firstType,
      width: firstWidth,
      passed: false,
      judged: false,
    });
    if (Math.random() < 0.28) {
      s.obstacles.push({
        x: canvas.width + 50 + firstWidth + 70 + Math.random() * 30,
        type: firstType === 'high' ? 'low' : 'high',
        width: 38 + Math.random() * 18,
        passed: false,
        judged: false,
      });
    }
    s.nextObstacle = C.obstacleInterval * (0.7 + Math.random() * 0.6);
  }

  // Move obstacles
  const scrollSpeed = s.speed * 3;
  for (let obs of s.obstacles) {
    obs.x -= scrollSpeed * dt * 60;
  }

  // Collision check
  const playerX = canvas.width * 0.2;
  const groundY = canvas.height * 0.7;
  const playerW = 30;
  const playerH = s.ducking ? 25 : 50;
  const playerTop = groundY - playerH + s.playerY * 3;

  for (let obs of s.obstacles) {
    if (obs.passed) continue;
    if (obs.x < playerX - 30) { obs.passed = true; continue; }
    if (obs.x > playerX + playerW + 10) continue;

    // Check collision
    const obsH = obs.type === 'high' ? 40 : 30;
    const obsTop = obs.type === 'high' ? groundY - 60 : groundY - obsH;

    if (playerX + playerW > obs.x && playerX < obs.x + obs.width) {
      if (obs.type === 'low' && s.playerY >= -1 && !s.jumping) {
        // Hit a low obstacle while on ground
        if (s.hitCooldown <= 0) {
          s.momentum = Math.max(0.5, s.momentum - 0.15);
          s.hitCooldown = 0.8;
          s.shake = 0.35;
          s.dodgeCombo = 0;
          sfx('hit');
          setTimeout(() => { s.momentum = Math.min(1, s.momentum + 0.08); }, 1500);
        }
        obs.passed = true;
      } else if (obs.type === 'high' && !s.ducking && s.playerY > -3) {
        if (s.hitCooldown <= 0) {
          s.momentum = Math.max(0.5, s.momentum - 0.15);
          s.hitCooldown = 0.8;
          s.shake = 0.35;
          s.dodgeCombo = 0;
          sfx('hit');
          setTimeout(() => { s.momentum = Math.min(1, s.momentum + 0.08); }, 1500);
        }
        obs.passed = true;
      } else {
        obs.passed = true; // Successfully dodged
      }
    }
  }

  // Remove off-screen obstacles
  s.obstacles = s.obstacles.filter(o => o.x > -100);

  for (const obs of s.obstacles) {
    if (obs.judged || obs.x > playerX - 8) continue;
    obs.judged = true;
    const recentAction = performance.now() - s.lastActionTime < 700;
    const perfectLow = obs.type === 'low' && recentAction && s.lastAction === 'jump' && s.playerY < -7;
    const perfectHigh = obs.type === 'high' && recentAction && s.lastAction === 'duck' && s.ducking;
    if (perfectLow || perfectHigh) {
      s.dodgeCombo += 1;
      s.boostTimer = 1.1;
      s.momentum = Math.min(1.16, s.momentum + 0.05);
      s.particles.push({
        x: playerX + 12,
        y: groundY - 18,
        vx: -1 + Math.random() * 2,
        vy: -Math.random() * 3 - 1,
        life: 0.45,
        color: '#fff59d',
      });
      setHudCallout(`Perfect dodge x${s.dodgeCombo}`, 'success');
    } else if (!obs.passed) {
      s.dodgeCombo = 0;
    }
  }

  const nextObstacle = s.obstacles.find(o => !o.passed && o.x > playerX - 20);
  if (nextObstacle && nextObstacle.x < playerX + 170) {
    s.upcomingCue = nextObstacle.type === 'low' ? 'Jump the hay bale' : 'Duck the banner';
    setHudCallout(s.upcomingCue, 'warning');
  } else if (remainingTimePressure()) {
    setHudCallout('Push for the line.', 'danger');
  } else {
    s.upcomingCue = '';
  }

  // Cloud parallax
  s.cloudX -= scrollSpeed * 0.3 * dt * 60;
  updateScreenShake(s, dt);
  for (const particle of s.particles) {
    particle.x += particle.vx * 2;
    particle.y += particle.vy * 2;
    particle.life -= dt;
  }
  s.particles = s.particles.filter(p => p.life > 0);

  // Check win
  if (s.distance >= C.trackLength && !s.finished) {
    endGame(true);
  }
}

function remainingTimePressure() {
  if (!gameState || typeof gameState.opponentTime !== 'number') return false;
  return gameState.opponentTime - gameState.opponentElapsed <= 6;
}

function renderLaufer() {
  const w = canvas.width, h = canvas.height;
  const s = gameState;
  const groundY = h * 0.7;
  const stride = Math.sin(performance.now() * 0.015);
  ctx.save();
  applyScreenShake(s);

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#87ceeb');
  skyGrad.addColorStop(1, '#b8e4f9');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, groundY);

  // Sun and distant hills
  ctx.fillStyle = 'rgba(255,224,130,0.95)';
  ctx.beginPath();
  ctx.arc(w * 0.82, 90, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9ccc65';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(w * 0.18, groundY - 90, w * 0.36, groundY);
  ctx.quadraticCurveTo(w * 0.53, groundY - 70, w * 0.74, groundY);
  ctx.quadraticCurveTo(w * 0.88, groundY - 55, w, groundY);
  ctx.closePath();
  ctx.fill();

  // Clouds
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 4; i++) {
    const cx = ((s.cloudX + i * 250) % (w + 200)) - 100;
    const cy = 60 + i * 40;
    drawCloud(cx, cy, 30 + i * 10);
  }

  // Grass
  const grassGrad = ctx.createLinearGradient(0, groundY, 0, h);
  grassGrad.addColorStop(0, '#4caf50');
  grassGrad.addColorStop(0.3, '#388e3c');
  grassGrad.addColorStop(1, '#2e7d32');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, groundY, w, h - groundY);

  // Road
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(0, groundY - 6, w, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < w; i += 46) {
    ctx.fillRect((i - (s.distance * 3) % 46), groundY - 1, 24, 2);
  }

  // Crowd blocks
  for (let i = 0; i < 7; i++) {
    const px = 18 + i * ((w - 36) / 6);
    drawVillagerSprite(px, groundY - 24 - (i % 2) * 6, 0.36, {
      shirt: i % 2 ? '#d77a32' : '#6c8f3c',
      accent: '#4b3a32',
      alpha: 0.7,
      hat: i % 3 === 0,
    });
    drawVillagerSprite(px, groundY + 34 + (i % 2) * 6, 0.32, {
      shirt: i % 2 ? '#8c5ad6' : '#d65a7a',
      accent: '#4b3a32',
      alpha: 0.55,
    });
  }

  // Decorative eggs along road
  const scrollOffset = s.distance * 3;
  for (let egg of s.eggMarkers) {
    const ex = ((egg.x * 3 - scrollOffset) % (w + 200)) - 100;
    if (ex < -20 || ex > w + 20) continue;
    drawEggSprite(ex, groundY + 20 * egg.side + (egg.side > 0 ? 8 : -8), 6.5, egg.side * 0.5, { alpha: 0.85 });
  }

  // Obstacles
  for (let obs of s.obstacles) {
    if (obs.type === 'low') {
      // Hay bale
      ctx.fillStyle = '#d4a017';
      ctx.fillRect(obs.x, groundY - 30, obs.width, 30);
      ctx.fillStyle = '#c0962a';
      ctx.fillRect(obs.x + 3, groundY - 27, obs.width - 6, 24);
      // Straw lines
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(obs.x + 5, groundY - 25 + i * 8);
        ctx.lineTo(obs.x + obs.width - 5, groundY - 25 + i * 8);
        ctx.stroke();
      }
    } else {
      // Tree branch / banner
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(obs.x, groundY - 65, obs.width, 12);
      // Ribbons
      ctx.fillStyle = '#e74c3c';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(obs.x + 5 + i * 15, groundY - 53, 4, 15);
      }
    }
  }

  // Player
  const playerX = w * 0.2;
  const pY = groundY + s.playerY * 3;
  if (s.hitCooldown > 0.5) {
    ctx.globalAlpha = 0.68 + Math.sin(performance.now() * 0.02) * 0.2;
  }
  drawVillagerSprite(playerX + 14, pY - 34, 1, {
    shirt: '#2f80ed',
    accent: '#114f9b',
    lean: s.jumping ? -0.18 : s.ducking ? 0.12 : 0,
    crouch: s.ducking ? 1 : 0,
    armLift: s.jumping ? 0.45 : 0.1,
    legStride: s.jumping ? 0.2 : stride,
    hat: true,
  });
  ctx.globalAlpha = 1;

  // Distance marker
  const distLeft = Math.max(0, CONFIG.laufer.trackLength - s.distance).toFixed(0);

  // Finish flag
  ctx.font = '20px serif';
  ctx.fillText('\u{1F3C1}', w * 0.92, groundY - 15);

  for (const particle of s.particles) {
    ctx.globalAlpha = particle.life * 1.4;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Speed indicator
  ctx.fillStyle = s.momentum < 0.8 ? '#e74c3c' : '#4caf50';
  ctx.font = '12px sans-serif';
  ctx.fillText('Speed: ' + (s.momentum * 100).toFixed(0) + '%', 12, h - 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px sans-serif';
  ctx.fillText(distLeft + 'm left', w - 78, groundY - 18);
  if (s.dodgeCombo > 1) {
    ctx.fillStyle = '#fff7bf';
    ctx.font = '14px sans-serif';
    ctx.fillText(`combo x${s.dodgeCombo}`, 12, h - 40);
  }
  ctx.restore();
}

function drawCloud(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.8, y - r * 0.3, r * 0.7, 0, Math.PI * 2);
  ctx.arc(x + r * 1.4, y, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function applyScreenShake(state) {
  if (!state.shake || state.shake <= 0) return;
  const amount = state.shake * 10;
  const dx = (Math.random() - 0.5) * amount;
  const dy = (Math.random() - 0.5) * amount;
  ctx.translate(dx, dy);
}

function updateScreenShake(state, dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
}

function drawShadow(x, y, width, height, alpha = 0.16) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEggSprite(x, y, size, rotation = 0, options = {}) {
  const { cracked = false, glow = 0, alpha = 1 } = options;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  if (glow > 0) {
    ctx.fillStyle = `rgba(255,244,190,${0.18 * glow})`;
    ctx.beginPath();
    ctx.ellipse(0, 1, size * 0.95, size * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(-size * 0.4, -size, size * 0.6, size);
  grad.addColorStop(0, '#fffdf8');
  grad.addColorStop(0.5, '#f3ede3');
  grad.addColorStop(1, '#d6cab8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.75, -size * 0.9, size * 0.9, size * 0.1, 0, size);
  ctx.bezierCurveTo(-size * 0.9, size * 0.1, -size * 0.75, -size * 0.9, 0, -size);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,102,86,0.35)';
  ctx.lineWidth = Math.max(1, size * 0.08);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.moveTo(-size * 0.25, -size * 0.5);
  ctx.quadraticCurveTo(-size * 0.05, -size * 0.9, size * 0.15, -size * 0.45);
  ctx.stroke();
  if (cracked) {
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(1.5, size * 0.12);
    ctx.beginPath();
    ctx.moveTo(-size * 0.25, -size * 0.15);
    ctx.lineTo(-size * 0.05, size * 0.05);
    ctx.lineTo(size * 0.08, -size * 0.02);
    ctx.lineTo(size * 0.22, size * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBasketSprite(x, y, width, height, options = {}) {
  const { fill = '#8d6e63', stroke = '#5d4037', alpha = 1 } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-width / 2, -height * 0.2);
  ctx.quadraticCurveTo(-width * 0.42, height * 0.55, 0, height * 0.58);
  ctx.quadraticCurveTo(width * 0.42, height * 0.55, width / 2, -height * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-width * 0.34, i * height * 0.14);
    ctx.lineTo(width * 0.34, i * height * 0.14);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, -height * 0.1, width * 0.34, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawVillagerSprite(x, y, scale, options = {}) {
  const {
    shirt = '#2f80ed',
    skin = '#f2bf8a',
    accent = '#1f5fb8',
    facing = 1,
    lean = 0,
    crouch = 0,
    armLift = 0,
    legStride = 0,
    basket = false,
    hat = false,
    alpha = 1,
  } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate(lean);
  const headR = 10 * scale;
  const bodyH = (28 - crouch * 6) * scale;
  const bodyW = 16 * scale;
  const hipY = 18 * scale;
  drawShadow(0, hipY + 18 * scale, 12 * scale, 4 * scale, 0.14);
  ctx.fillStyle = shirt;
  ctx.fillRect(-bodyW / 2, -2 * scale, bodyW, bodyH);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -headR - 4 * scale, headR, 0, Math.PI * 2);
  ctx.fill();
  if (hat) {
    ctx.fillStyle = accent;
    ctx.fillRect(-headR * 0.9, -headR * 1.95, headR * 1.8, headR * 0.65);
    ctx.fillRect(-headR * 1.1, -headR * 1.45, headR * 2.2, headR * 0.18);
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.25, 4 * scale);
  ctx.lineTo(-bodyW * 0.7, 10 * scale + armLift * 10 * scale);
  ctx.moveTo(bodyW * 0.25, 4 * scale);
  ctx.lineTo(bodyW * 0.75, 10 * scale - armLift * 6 * scale);
  ctx.moveTo(-bodyW * 0.18, hipY);
  ctx.lineTo(-bodyW * 0.3 - legStride * 10 * scale, hipY + 14 * scale);
  ctx.moveTo(bodyW * 0.18, hipY);
  ctx.lineTo(bodyW * 0.3 + legStride * 10 * scale, hipY + 14 * scale);
  ctx.stroke();
  if (basket) {
    drawBasketSprite(bodyW * 0.9, 10 * scale, 18 * scale, 10 * scale, { alpha: 0.95 });
  }
  ctx.restore();
}

// ============================================
// EIERLESER MODE
// ============================================
let eierleserInput = {};

function initEierleser() {
  const C = CONFIG.eierleser;
  gameState = {
    elapsed: 0,
    opponentElapsed: 0,
    opponentTime: C.opponentTime + (Math.random() * 6 - 3),
    eggsCompleted: 0,
    eggsBroken: 0,
    finished: false,
    lastTime: performance.now(),
    lastTickSec: -1,
    // Eierleser specific
    currentEgg: null,
    flyingEggs: [],
    catcherX: 0.5, // Fänger position (fraction)
    dragStart: null,
    dragCurrent: null,
    isDragging: false,
    readyForNext: true,
    nextEggDelay: 0,
    particles: [],
    throwCount: 0,
    aimQuality: null,
    shake: 0,
    streak: 0,
    score: 0,
    catcherPhase: 0,
    targetGlow: 0,
  };

  spawnEierleserEgg();
  addEierleserListeners();
}

function spawnEierleserEgg() {
  if (gameState.eggsCompleted + gameState.eggsBroken >= CONFIG.totalEggs) return;
  const w = canvas.width;
  const h = canvas.height;
  gameState.currentEgg = {
    x: w * 0.5,
    y: h * CONFIG.eierleser.throwZoneY,
    visible: true,
  };
  gameState.readyForNext = false;
}

function addEierleserListeners() {
  const onTouchStart = (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const egg = gameState.currentEgg;
    if (!egg || !egg.visible) return;
    const dist = Math.hypot(t.clientX - egg.x, t.clientY - egg.y);
    if (dist < 60) {
      gameState.isDragging = true;
      gameState.dragStart = { x: t.clientX, y: t.clientY, time: performance.now() };
      gameState.dragCurrent = { x: t.clientX, y: t.clientY };
    }
  };
  const onTouchMove = (e) => {
    e.preventDefault();
    if (gameState.isDragging) {
      gameState.dragCurrent = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };
  const onTouchEnd = (e) => {
    e.preventDefault();
    if (gameState.isDragging && gameState.dragStart) {
      throwEgg();
    }
    gameState.isDragging = false;
    gameState.dragStart = null;
    gameState.dragCurrent = null;
  };

  // Mouse fallback
  const onMouseDown = (e) => {
    const egg = gameState.currentEgg;
    if (!egg || !egg.visible) return;
    const dist = Math.hypot(e.clientX - egg.x, e.clientY - egg.y);
    if (dist < 60) {
      gameState.isDragging = true;
      gameState.dragStart = { x: e.clientX, y: e.clientY, time: performance.now() };
      gameState.dragCurrent = { x: e.clientX, y: e.clientY };
    }
  };
  const onMouseMove = (e) => {
    if (gameState.isDragging) {
      gameState.dragCurrent = { x: e.clientX, y: e.clientY };
    }
  };
  const onMouseUp = (e) => {
    if (gameState.isDragging && gameState.dragStart) throwEgg();
    gameState.isDragging = false;
  };

  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);

  gameState._listeners = [
    ['touchstart', onTouchStart, canvas],
    ['touchmove', onTouchMove, canvas],
    ['touchend', onTouchEnd, canvas],
    ['mousedown', onMouseDown, canvas],
    ['mousemove', onMouseMove, canvas],
    ['mouseup', onMouseUp, canvas],
  ];
}

function throwEgg() {
  const s = gameState;
  if (!s.currentEgg || !s.currentEgg.visible) return;

  const dx = s.dragCurrent.x - s.dragStart.x;
  const dy = s.dragCurrent.y - s.dragStart.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 20) return; // Too short, ignore

  const power = Math.min(1, dist / (canvas.height * 0.3));
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  sfx('throw');

  // Calculate accuracy
  const C = CONFIG.eierleser;
  const targetX = canvas.width * s.catcherX;

  const isGoodPower = power >= C.perfectPower.min && power <= C.perfectPower.max;
  const isGoodAngle = angle >= C.perfectAngle.min - 20 && angle <= C.perfectAngle.max + 10 && dy < 0;
  const landX = s.currentEgg.x + dx * 2;
  const targetError = Math.abs(landX - targetX);
  let rating = 'bad';
  if (isGoodPower && isGoodAngle && targetError < 24) rating = 'perfect';
  else if (dy < 0 && targetError < 58 && power >= 0.28 && power <= 0.85) rating = 'good';
  else if (dy < 0 && targetError < 88 && power >= 0.2 && power <= 0.95) rating = 'ok';
  s.aimQuality =
    rating === 'perfect' ? 'Perfect throw' :
    rating === 'good' ? 'Great throw' :
    rating === 'ok' ? 'Messy but catchable' :
    power > 0.85 ? 'Too strong' :
    dy >= 0 ? 'Throw upward' : 'Adjust your arc';
  const breaks = rating === 'bad';

  s.flyingEggs.push({
    x: s.currentEgg.x,
    y: s.currentEgg.y,
    vx: dx * 0.03,
    vy: dy * 0.03 - 4,
    targetX: targetX,
    targetY: canvas.height * C.targetZoneY,
    breaks: breaks,
    rating,
    progress: 0,
    startX: s.currentEgg.x,
    startY: s.currentEgg.y,
  });

  s.currentEgg.visible = false;
  s.throwCount++;
}

function updateEierleser(dt) {
  const s = gameState;
  const h = canvas.height;
  const C = CONFIG.eierleser;

  // Update flying eggs
  for (let egg of s.flyingEggs) {
    egg.progress += dt * 2.5;
    // Parabolic arc
    const t = egg.progress;
    egg.x = egg.startX + (egg.targetX - egg.startX) * t;
    egg.y = egg.startY + (egg.targetY - egg.startY) * t - 150 * t * (1 - t);

    if (egg.progress >= 1 && !egg.done) {
      egg.done = true;
      if (egg.breaks) {
        s.eggsBroken++;
        s.shake = 0.28;
        s.streak = 0;
        sfx('break');
        // Splat particles
        for (let i = 0; i < 6; i++) {
          s.particles.push({
            x: egg.targetX, y: egg.targetY,
            vx: (Math.random() - 0.5) * 5,
            vy: (Math.random() - 0.5) * 5,
            life: 0.6,
            color: Math.random() > 0.5 ? '#f5d442' : '#ffffff',
          });
        }
      } else {
        s.eggsCompleted++;
        s.shake = 0.16;
        s.streak += 1;
        s.targetGlow = 0.35;
        s.score += egg.rating === 'perfect' ? 3 : egg.rating === 'good' ? 2 : 1;
        sfx('catch');
        for (let i = 0; i < 5; i++) {
          s.particles.push({
            x: egg.targetX,
            y: egg.targetY,
            vx: (Math.random() - 0.5) * 4,
            vy: -Math.random() * 3 - 1,
            life: 0.45,
            color: '#fff6b3',
          });
        }
      }

      // Check fail
      if (s.eggsBroken > CONFIG.maxBroken) {
        endGame(false);
        return;
      }
      // Check win
      if (s.eggsCompleted >= CONFIG.totalEggs) {
        endGame(true);
        return;
      }
      // Queue next egg
      s.readyForNext = true;
      s.nextEggDelay = egg.rating === 'perfect' ? 0.2 : 0.32;
    }
  }
  s.flyingEggs = s.flyingEggs.filter(e => !e.done);

  // Spawn next egg after delay
  if (s.readyForNext) {
    s.nextEggDelay -= dt;
    if (s.nextEggDelay <= 0) {
      s.readyForNext = false;
      spawnEierleserEgg();
    }
  }

  // Update particles
  for (let p of s.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= dt;
  }
  s.particles = s.particles.filter(p => p.life > 0);

  // Animate catcher wandering
  s.catcherPhase += dt;
  s.catcherX = 0.5 + Math.sin(s.catcherPhase * 1.2) * 0.18 + Math.sin(s.catcherPhase * 2.1) * 0.05;
  s.catcherX = Math.max(0.24, Math.min(0.76, s.catcherX));
  if (s.targetGlow > 0) s.targetGlow -= dt;
  updateScreenShake(s, dt);

  if (s.isDragging) {
    setHudCallout('Drag for a medium arc into the catcher halo.', 'info');
  } else if (s.aimQuality) {
    const goodThrow = /Perfect|Great/.test(s.aimQuality);
    setHudCallout(s.aimQuality + (s.streak > 1 ? ` · streak x${s.streak}` : ''), goodThrow ? 'success' : 'warning');
  }
}

function renderEierleser() {
  const w = canvas.width, h = canvas.height;
  const s = gameState;
  ctx.save();
  applyScreenShake(s);

  // Background - village green
  ctx.fillStyle = '#87ceeb';
  ctx.fillRect(0, 0, w, h * 0.3);
  ctx.fillStyle = '#4caf50';
  ctx.fillRect(0, h * 0.3, w, h * 0.7);

  // Road marking
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(w * 0.1, 0, w * 0.8, h);
  ctx.fillStyle = '#a1887f';
  ctx.fillRect(w * 0.12, 0, w * 0.76, h);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < h; i += 50) {
    ctx.fillRect(w * 0.49, i, 6, 26);
  }

  // Village houses in background
  ctx.fillStyle = '#e8d5b7';
  for (let i = 0; i < 3; i++) {
    const hx = w * 0.15 + i * w * 0.3;
    ctx.fillRect(hx, h * 0.05, 40, 35);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(hx - 5, h * 0.05);
    ctx.lineTo(hx + 20, h * 0.05 - 20);
    ctx.lineTo(hx + 45, h * 0.05);
    ctx.fill();
    ctx.fillStyle = '#e8d5b7';
  }

  // Fänger (catcher) at top
  const catcherX = s.catcherX * w;
  const catcherY = h * CONFIG.eierleser.targetZoneY;
  ctx.strokeStyle = `rgba(255,255,255,${0.35 + Math.max(0, s.targetGlow) * 0.6})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(catcherX, catcherY + 10, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(catcherX, catcherY + 10, 20, 0, Math.PI * 2);
  ctx.stroke();
  drawVillagerSprite(catcherX, catcherY - 16, 0.92, {
    shirt: '#d97706',
    accent: '#7c2d12',
    armLift: -0.1,
  });
  drawBasketSprite(catcherX, catcherY + 16, 48, 24);

  // Current egg (draggable)
  if (s.currentEgg && s.currentEgg.visible) {
    let ex = s.currentEgg.x;
    let ey = s.currentEgg.y;

    // Draw drag line
    if (s.isDragging && s.dragStart && s.dragCurrent) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      const dx = s.dragCurrent.x - s.dragStart.x;
      const dy = s.dragCurrent.y - s.dragStart.y;
      const landX = ex + dx * 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (let step = 0; step <= 14; step++) {
        const t = step / 14;
        const px = ex + (landX - ex) * t;
        const py = ey + (catcherY - ey) * t - 150 * t * (1 - t);
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Power indicator
      const power = Math.hypot(dx, dy) / (h * 0.3);
      const barH = Math.min(1, power) * 60;
      ctx.fillStyle = power > 0.7 ? '#e74c3c' : power > 0.4 ? '#4caf50' : '#f5d442';
      ctx.fillRect(w - 30, ey - 30, 12, -barH);
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 1;
      ctx.strokeRect(w - 30, ey - 90, 12, 60);

      const releaseText = power > 0.8 ? 'Too hard' : power > 0.4 ? 'Good power' : 'More power';
      ctx.fillStyle = '#ffffff';
      ctx.font = '12px sans-serif';
      ctx.fillText(releaseText, w - 56, ey - 102);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(landX, catcherY + 12, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Egg
    drawEggSprite(ex, ey - 8, 15, 0, { glow: 1 });

    // Hint circle
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey - 8, 35, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Flying eggs
  for (let egg of s.flyingEggs) {
    const rotation = egg.progress * Math.PI * 2;
    for (let i = 2; i >= 1; i--) {
      drawEggSprite(
        egg.x - egg.targetX * 0.01 * i,
        egg.y + i * 8,
        10,
        rotation,
        { alpha: 0.18 * i }
      );
    }
    drawEggSprite(egg.x, egg.y, 12, rotation, { cracked: egg.breaks && egg.progress > 0.82 });
  }

  // Particles
  for (let p of s.particles) {
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Egg pile (player's side)
  const pileX = w * 0.5;
  const pileY = h * 0.88;
  const remaining = CONFIG.totalEggs - s.eggsCompleted - s.eggsBroken - s.flyingEggs.length - (s.currentEgg && s.currentEgg.visible ? 1 : 0);
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText(Math.max(0, remaining) + ' eggs remaining', pileX, pileY + 20);
  if (s.aimQuality) {
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#fffde7';
    ctx.fillText(s.aimQuality, pileX, pileY - 34);
  }

  // Draw mini egg pile
  const pileCount = Math.min(remaining, 10);
  for (let i = 0; i < pileCount; i++) {
    drawEggSprite(pileX - 40 + (i % 5) * 18, pileY - Math.floor(i / 5) * 14 - 5, 7, (i % 2 ? 0.2 : -0.2));
  }
  if (s.streak > 1) {
    ctx.fillStyle = '#fff4b5';
    ctx.font = '14px sans-serif';
    ctx.fillText(`streak x${s.streak}`, pileX, pileY - 52);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`score ${s.score}`, pileX, pileY + 38);

  ctx.textAlign = 'start';
  ctx.restore();
}

// ============================================
// FÄNGER MODE
// ============================================
let faengerInput = {};

function nextFaengerPattern() {
  const patterns = [
    [2],
    [1, 3],
    [3, 1],
    [0, 2, 4],
    [4, 2, 0],
    [1, 2, 3],
    [2, 2, 1, 3],
    [3, 2, 1, 2],
  ];
  return patterns[Math.floor(Math.random() * patterns.length)].slice();
}

function initFaenger() {
  const C = CONFIG.faenger;
  gameState = {
    elapsed: 0,
    opponentElapsed: 0,
    opponentTime: C.opponentTime + (Math.random() * 6 - 3),
    eggsCompleted: 0,
    eggsBroken: 0,
    finished: false,
    lastTime: performance.now(),
    lastTickSec: -1,
    // Fänger specific
    basketX: 0.5, // fraction
    eggs: [],
    nextEggTimer: 0,
    totalLaunched: 0,
    particles: [],
    catchFlash: 0,
    shake: 0,
    combo: 0,
    bestCombo: 0,
    patternQueue: [],
  };

  faengerInput = { targetX: 0.5, touching: false };
  addFaengerListeners();
}

function addFaengerListeners() {
  const onTouchStart = (e) => {
    e.preventDefault();
    faengerInput.touching = true;
    faengerInput.targetX = e.touches[0].clientX / canvas.width;
  };
  const onTouchMove = (e) => {
    e.preventDefault();
    if (faengerInput.touching) {
      faengerInput.targetX = e.touches[0].clientX / canvas.width;
    }
  };
  const onTouchEnd = (e) => {
    e.preventDefault();
    faengerInput.touching = false;
  };
  const onMouseDown = (e) => {
    faengerInput.targetX = e.clientX / canvas.width;
  };
  const onMouseMove = (e) => {
    faengerInput.targetX = e.clientX / canvas.width;
  };
  const onKeyDown = (e) => {
    if (e.code === 'ArrowLeft') faengerInput.targetX = Math.max(0.05, faengerInput.targetX - 0.05);
    if (e.code === 'ArrowRight') faengerInput.targetX = Math.min(0.95, faengerInput.targetX + 0.05);
  };

  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  document.addEventListener('keydown', onKeyDown);

  gameState._listeners = [
    ['touchstart', onTouchStart, canvas],
    ['touchmove', onTouchMove, canvas],
    ['touchend', onTouchEnd, canvas],
    ['mousedown', onMouseDown, canvas],
    ['mousemove', onMouseMove, canvas],
    ['keydown', onKeyDown, document],
  ];
}

function updateFaenger(dt) {
  const s = gameState;
  const C = CONFIG.faenger;
  const w = canvas.width, h = canvas.height;

  // Move basket toward target
  const diff = faengerInput.targetX - s.basketX;
  s.basketX += diff * 8 * dt;
  s.basketX = Math.max(0.08, Math.min(0.92, s.basketX));

  // Spawn eggs
  if (s.totalLaunched < CONFIG.totalEggs) {
    s.nextEggTimer -= dt * 1000;
    if (s.nextEggTimer <= 0) {
      if (s.patternQueue.length === 0) s.patternQueue = nextFaengerPattern();
      const laneIndex = s.patternQueue.shift();
      const lanePositions = [0.16, 0.32, 0.5, 0.68, 0.84];
      const throwX = lanePositions[laneIndex] ?? 0.5;
      const wobble = (Math.random() - 0.5) * 1.2;
      s.eggs.push({
        x: throwX * w,
        y: -20,
        vy: C.eggFallSpeed * (0.8 + Math.random() * 0.4),
        vx: wobble,
        laneIndex,
        rotation: 0,
      });
      s.totalLaunched++;

      // Speed up as game progresses
      const progress = s.totalLaunched / CONFIG.totalEggs;
      const interval = C.eggInterval * (1 - progress * 0.22);
      s.nextEggTimer = s.patternQueue.length > 0 ? interval * 0.55 : interval * (0.9 + Math.random() * 0.25);
    }
  }

  // Update eggs
  const basketPixelX = s.basketX * w;
  const basketY = h * C.catchZoneY;
  const comboWidthBonus = Math.min(24, s.combo * 4);
  const basketHalfW = (C.basketWidth + comboWidthBonus) / 2;

  for (let egg of s.eggs) {
    egg.y += egg.vy * dt * 60;
    egg.x += egg.vx * dt * 60;
    egg.rotation += dt * 3;

    // Check if at catch zone
    if (egg.y >= basketY - 10 && !egg.resolved) {
      egg.resolved = true;
      const caught = Math.abs(egg.x - basketPixelX) < basketHalfW;
      if (caught) {
        s.eggsCompleted++;
        s.combo += 1;
        s.bestCombo = Math.max(s.bestCombo, s.combo);
        sfx('catch');
        s.catchFlash = 0.2;
        s.shake = 0.14;
        for (let i = 0; i < 4; i++) {
          s.particles.push({
            x: basketPixelX,
            y: basketY,
            vx: (Math.random() - 0.5) * 3,
            vy: -Math.random() * 3 - 1,
            life: 0.35,
            color: '#e8f5a2',
          });
        }
      } else {
        s.eggsBroken++;
        s.combo = 0;
        s.shake = 0.24;
        sfx('break');
        // Splat
        for (let i = 0; i < 5; i++) {
          s.particles.push({
            x: egg.x, y: egg.y,
            vx: (Math.random() - 0.5) * 4,
            vy: -Math.random() * 3,
            life: 0.5,
            color: Math.random() > 0.5 ? '#f5d442' : '#fff',
          });
        }
      }

      // Check fail
      if (s.eggsBroken > CONFIG.maxBroken) {
        endGame(false);
        return;
      }
      // Check win
      if (s.eggsCompleted + s.eggsBroken >= CONFIG.totalEggs) {
        if (s.eggsCompleted >= CONFIG.totalEggs - CONFIG.maxBroken) {
          endGame(true);
        }
        // If all eggs launched and resolved
        return;
      }
    }
  }
  s.eggs = s.eggs.filter(e => e.y < h + 50);

  // Check if all eggs done
  if (s.totalLaunched >= CONFIG.totalEggs && s.eggs.length === 0 && !s.finished) {
    endGame(s.eggsBroken <= CONFIG.maxBroken);
  }

  // Catch flash
  if (s.catchFlash > 0) s.catchFlash -= dt;

  if (s.eggs.length > 0) {
    const nextEgg = s.eggs.find(egg => !egg.resolved);
    if (nextEgg) {
      const distance = Math.abs(nextEgg.x - basketPixelX);
      const linedUp = distance < basketHalfW * 0.75;
      const comboText = s.combo > 1 ? ` · combo x${s.combo}` : '';
      setHudCallout(linedUp ? 'You are lined up for the next catch.' + comboText : 'Slide under the shadow, then hold.', linedUp ? 'success' : 'warning');
    }
  }
  updateScreenShake(s, dt);

  // Update particles
  for (let p of s.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 5 * dt;
    p.life -= dt;
  }
  s.particles = s.particles.filter(p => p.life > 0);
}

function renderFaenger() {
  const w = canvas.width, h = canvas.height;
  const s = gameState;
  const C = CONFIG.faenger;
  ctx.save();
  applyScreenShake(s);

  // Background
  ctx.fillStyle = '#87ceeb';
  ctx.fillRect(0, 0, w, h * 0.25);

  // Village scene top
  ctx.fillStyle = '#4caf50';
  ctx.fillRect(0, h * 0.25, w, h * 0.75);

  // Road
  ctx.fillStyle = '#a1887f';
  ctx.fillRect(w * 0.05, 0, w * 0.9, h);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 24; i < h; i += 56) {
    ctx.fillRect(w * 0.5 - 4, i, 8, 24);
  }

  // Crowd indicators (simple)
  for (let i = 0; i < 6; i++) {
    const cx = w * 0.02 + Math.sin(i + s.elapsed) * 3;
    const cy = h * 0.3 + i * h * 0.1;
    drawVillagerSprite(cx, cy - 8, 0.3, {
      shirt: i % 2 ? '#ca8a04' : '#2563eb',
      accent: '#3f2e21',
      alpha: 0.6,
    });
    drawVillagerSprite(w - 25 + Math.sin(i + s.elapsed + 1) * 3, cy - 8, 0.3, {
      shirt: i % 2 ? '#be185d' : '#6d28d9',
      accent: '#3f2e21',
      alpha: 0.6,
    });
  }

  // Eierleser (thrower) at top
  const throwerX = w * 0.5 + Math.sin(s.elapsed * 2) * 30;
  const throwerY = h * 0.08;
  drawVillagerSprite(throwerX, throwerY - 6, 0.8, {
    shirt: '#d97706',
    accent: '#7c2d12',
    armLift: 0.45,
  });
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('Eierleser', throwerX, throwerY + 18);

  // Falling eggs
  for (let egg of s.eggs) {
    if (egg.resolved) continue;
    const shadowY = h * C.catchZoneY;
    const shadowScale = Math.max(0.2, Math.min(1, egg.y / shadowY));
    drawShadow(egg.x, shadowY + 18, 8 + shadowScale * 14, 4 + shadowScale * 5, 0.16);
    drawEggSprite(egg.x, egg.y, 12, egg.rotation);
  }

  // Basket / Player
  const basketX = s.basketX * w;
  const basketY = h * C.catchZoneY;

  // Catch flash effect
  if (s.catchFlash > 0) {
    ctx.fillStyle = 'rgba(76, 175, 80, ' + (s.catchFlash * 2) + ')';
    ctx.beginPath();
    ctx.arc(basketX, basketY, 50, 0, Math.PI * 2);
    ctx.fill();
  }

  // Person
  drawVillagerSprite(basketX, basketY - 34, 0.95, {
    shirt: '#16a34a',
    accent: '#166534',
    armLift: 0.08,
    legStride: Math.max(-0.4, Math.min(0.4, (faengerInput.targetX - s.basketX) * 4)),
  });

  // Basket
  drawBasketSprite(basketX, basketY + 8, C.basketWidth + Math.min(24, s.combo * 4), 26);

  // Caught eggs in basket
  const caughtShow = Math.min(s.eggsCompleted, 5);
  for (let i = 0; i < caughtShow; i++) {
    drawEggSprite(basketX - 15 + i * 8, basketY + 12, 4.8, i * 0.3, { alpha: 0.9 });
  }
  if (s.combo > 1) {
    ctx.fillStyle = '#fff4b5';
    ctx.font = '14px sans-serif';
    ctx.fillText(`combo x${s.combo}`, basketX, basketY - 56);
  }

  // Particles (splats)
  for (let p of s.particles) {
    ctx.globalAlpha = p.life * 2;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Guide line for basket zone
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(0, basketY);
  ctx.lineTo(w, basketY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'start';
  ctx.restore();
}

// ---- INPUT CLEANUP ----
function removeInputListeners() {
  if (gameState._listeners) {
    for (let [evt, fn, el] of gameState._listeners) {
      el.removeEventListener(evt, fn);
    }
    gameState._listeners = [];
  }
  if (gameState.eggTeamInterval) {
    clearInterval(gameState.eggTeamInterval);
  }
}

// ---- UTILITIES ----
function formatTime(s) {
  return s.toFixed(1) + 's';
}
