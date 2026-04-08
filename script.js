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
    eggFallSpeed: 3,
    eggInterval: 700,        // ms between eggs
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
    endGame(currentRole === 'laufer' ? false : false);
    // If opponent finishes first: Läufer loses (egg team done), egg roles lose (runner done)
    // Actually: Läufer wants to finish before egg team. If opponent (egg team) finishes, Läufer loses.
    // Egg roles want to finish before runner. If opponent (runner) finishes, egg roles lose.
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

  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  document.addEventListener('keydown', onKeyDown);

  gameState._listeners = [
    ['touchstart', onTouchStart, canvas],
    ['touchend', onTouchEnd, canvas],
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
    sfx('jump');
  }
  lauferInput.jumpPressed = false;

  // Handle duck
  if (lauferInput.duckPressed && !s.jumping) {
    s.ducking = true;
    s.duckTimer = C.duckDuration / 1000;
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
  s.speed = C.baseSpeed * s.momentum;
  s.distance += s.speed * dt * 60;

  // Generate obstacles
  s.nextObstacle -= dt * 1000;
  if (s.nextObstacle <= 0) {
    const type = Math.random() > 0.5 ? 'high' : 'low';
    s.obstacles.push({
      x: canvas.width + 50,
      type: type, // high = need to duck, low = need to jump
      width: 40 + Math.random() * 20,
      passed: false,
    });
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
          sfx('hit');
          setTimeout(() => { s.momentum = Math.min(1, s.momentum + 0.08); }, 1500);
        }
        obs.passed = true;
      } else if (obs.type === 'high' && !s.ducking && s.playerY > -3) {
        if (s.hitCooldown <= 0) {
          s.momentum = Math.max(0.5, s.momentum - 0.15);
          s.hitCooldown = 0.8;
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

  // Cloud parallax
  s.cloudX -= scrollSpeed * 0.3 * dt * 60;

  // Check win
  if (s.distance >= C.trackLength && !s.finished) {
    endGame(true);
  }
}

function renderLaufer() {
  const w = canvas.width, h = canvas.height;
  const s = gameState;
  const groundY = h * 0.7;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#87ceeb');
  skyGrad.addColorStop(1, '#b8e4f9');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, groundY);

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
  ctx.fillRect(0, groundY - 4, w, 8);

  // Decorative eggs along road
  const scrollOffset = s.distance * 3;
  for (let egg of s.eggMarkers) {
    const ex = ((egg.x * 3 - scrollOffset) % (w + 200)) - 100;
    if (ex < -20 || ex > w + 20) continue;
    ctx.font = '14px serif';
    ctx.fillText('\u{1F95A}', ex, groundY + 20 * egg.side + (egg.side > 0 ? 15 : -10));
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
  const pH = s.ducking ? 25 : 50;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(playerX + 15, groundY + 2, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hit flash
  if (s.hitCooldown > 0.5) {
    ctx.globalAlpha = 0.5 + Math.sin(performance.now() * 0.02) * 0.3;
  }

  // Body
  ctx.fillStyle = '#2196f3';
  const bodyW = 28;
  ctx.fillRect(playerX, pY - pH, bodyW, pH);

  // Head
  ctx.fillStyle = '#ffcc80';
  const headSize = s.ducking ? 10 : 14;
  ctx.beginPath();
  ctx.arc(playerX + bodyW / 2, pY - pH - headSize + 2, headSize, 0, Math.PI * 2);
  ctx.fill();

  // Running legs animation
  if (!s.jumping && !s.ducking) {
    const legPhase = Math.sin(performance.now() * 0.01) * 10;
    ctx.strokeStyle = '#1565c0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(playerX + 8, pY);
    ctx.lineTo(playerX + 8 + legPhase, pY + 12);
    ctx.moveTo(playerX + 20, pY);
    ctx.lineTo(playerX + 20 - legPhase, pY + 12);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  // Distance marker
  const progress = s.distance / CONFIG.laufer.trackLength;
  const markerX = w * 0.1 + progress * w * 0.8;
  ctx.fillStyle = 'var(--green)';
  ctx.font = '16px sans-serif';
  const distLeft = Math.max(0, CONFIG.laufer.trackLength - s.distance).toFixed(0);

  // Finish flag
  ctx.font = '20px serif';
  ctx.fillText('\u{1F3C1}', w * 0.92, groundY - 15);

  // Speed indicator
  ctx.fillStyle = s.momentum < 0.8 ? '#e74c3c' : '#4caf50';
  ctx.font = '12px sans-serif';
  ctx.fillText('Speed: ' + (s.momentum * 100).toFixed(0) + '%', 12, h - 20);
}

function drawCloud(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.8, y - r * 0.3, r * 0.7, 0, Math.PI * 2);
  ctx.arc(x + r * 1.4, y, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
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

  const dt = (performance.now() - s.dragStart.time) / 1000;
  const power = Math.min(1, dist / (canvas.height * 0.3));
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  sfx('throw');

  // Calculate accuracy
  const C = CONFIG.eierleser;
  const targetX = canvas.width * (0.3 + Math.random() * 0.4); // Fänger wanders
  s.catcherX = targetX / canvas.width;

  const isGoodPower = power >= C.perfectPower.min && power <= C.perfectPower.max;
  const isGoodAngle = angle >= C.perfectAngle.min - 20 && angle <= C.perfectAngle.max + 10 && dy < 0;

  // Determine landing
  const landX = s.currentEgg.x + dx * 2;
  const willBreak = !isGoodPower || !isGoodAngle || Math.abs(landX - targetX) > 80;
  const breakChance = willBreak ? 0.7 : 0.1;
  const breaks = Math.random() < breakChance;

  s.flyingEggs.push({
    x: s.currentEgg.x,
    y: s.currentEgg.y,
    vx: dx * 0.03,
    vy: dy * 0.03 - 4,
    targetX: targetX,
    targetY: canvas.height * C.targetZoneY,
    breaks: breaks,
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
        sfx('catch');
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
      s.nextEggDelay = 0.35;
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
  s.catcherX += Math.sin(s.elapsed * 1.5) * 0.001;
  s.catcherX = Math.max(0.2, Math.min(0.8, s.catcherX));
}

function renderEierleser() {
  const w = canvas.width, h = canvas.height;
  const s = gameState;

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
  ctx.font = '36px serif';
  ctx.textAlign = 'center';
  ctx.fillText('\u{1F9D1}', catcherX, catcherY - 10);
  // Basket
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.moveTo(catcherX - 25, catcherY + 5);
  ctx.lineTo(catcherX - 20, catcherY + 25);
  ctx.lineTo(catcherX + 20, catcherY + 25);
  ctx.lineTo(catcherX + 25, catcherY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Current egg (draggable)
  if (s.currentEgg && s.currentEgg.visible) {
    let ex = s.currentEgg.x;
    let ey = s.currentEgg.y;

    // Draw drag line
    if (s.isDragging && s.dragStart && s.dragCurrent) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      // Project throw direction
      const dx = s.dragCurrent.x - s.dragStart.x;
      const dy = s.dragCurrent.y - s.dragStart.y;
      ctx.lineTo(ex + dx * 2, ey + dy * 2 - 100);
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
    }

    // Egg
    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.fillText('\u{1F95A}', ex, ey);

    // Hint circle
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey - 8, 35, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Flying eggs
  for (let egg of s.flyingEggs) {
    ctx.font = '24px serif';
    ctx.textAlign = 'center';
    const rotation = egg.progress * Math.PI * 2;
    ctx.save();
    ctx.translate(egg.x, egg.y);
    ctx.rotate(rotation);
    ctx.fillText('\u{1F95A}', 0, 0);
    ctx.restore();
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

  // Draw mini egg pile
  const pileCount = Math.min(remaining, 10);
  for (let i = 0; i < pileCount; i++) {
    ctx.font = '16px serif';
    ctx.fillText('\u{1F95A}', pileX - 40 + (i % 5) * 18, pileY - Math.floor(i / 5) * 14);
  }

  ctx.textAlign = 'start';
}

// ============================================
// FÄNGER MODE
// ============================================
let faengerInput = {};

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
  canvas.addEventListener('mousemove', onMouseMove);
  document.addEventListener('keydown', onKeyDown);

  gameState._listeners = [
    ['touchstart', onTouchStart, canvas],
    ['touchmove', onTouchMove, canvas],
    ['touchend', onTouchEnd, canvas],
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
      // Vary horizontal position with slight bias toward player to be fair
      const throwX = 0.15 + Math.random() * 0.7;
      const wobble = (Math.random() - 0.5) * 2;
      s.eggs.push({
        x: throwX * w,
        y: -20,
        vy: C.eggFallSpeed * (0.8 + Math.random() * 0.4),
        vx: wobble,
        rotation: 0,
      });
      s.totalLaunched++;

      // Speed up as game progresses
      const progress = s.totalLaunched / CONFIG.totalEggs;
      const interval = C.eggInterval * (1 - progress * 0.4);
      s.nextEggTimer = interval * (0.7 + Math.random() * 0.6);
    }
  }

  // Update eggs
  const basketPixelX = s.basketX * w;
  const basketY = h * C.catchZoneY;
  const basketHalfW = C.basketWidth / 2;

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
        sfx('catch');
        s.catchFlash = 0.2;
      } else {
        s.eggsBroken++;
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

  // Background
  ctx.fillStyle = '#87ceeb';
  ctx.fillRect(0, 0, w, h * 0.25);

  // Village scene top
  ctx.fillStyle = '#4caf50';
  ctx.fillRect(0, h * 0.25, w, h * 0.75);

  // Road
  ctx.fillStyle = '#a1887f';
  ctx.fillRect(w * 0.05, 0, w * 0.9, h);

  // Crowd indicators (simple)
  ctx.font = '18px serif';
  for (let i = 0; i < 6; i++) {
    const cx = w * 0.02 + Math.sin(i + s.elapsed) * 3;
    const cy = h * 0.3 + i * h * 0.1;
    ctx.fillText('\u{1F9D1}', cx, cy);
    ctx.fillText('\u{1F9D1}', w - 25 + Math.sin(i + s.elapsed + 1) * 3, cy);
  }

  // Eierleser (thrower) at top
  const throwerX = w * 0.5 + Math.sin(s.elapsed * 2) * 30;
  const throwerY = h * 0.08;
  ctx.font = '28px serif';
  ctx.textAlign = 'center';
  ctx.fillText('\u{1F9D1}', throwerX, throwerY);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('Eierleser', throwerX, throwerY + 18);

  // Falling eggs
  for (let egg of s.eggs) {
    if (egg.resolved) continue;
    ctx.save();
    ctx.translate(egg.x, egg.y);
    ctx.rotate(egg.rotation);
    ctx.font = '26px serif';
    ctx.textAlign = 'center';
    ctx.fillText('\u{1F95A}', 0, 0);
    ctx.restore();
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
  ctx.font = '30px serif';
  ctx.textAlign = 'center';
  ctx.fillText('\u{1F9D1}', basketX, basketY - 30);

  // Basket
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.moveTo(basketX - C.basketWidth / 2, basketY - 5);
  ctx.lineTo(basketX - C.basketWidth / 2 + 8, basketY + 20);
  ctx.lineTo(basketX + C.basketWidth / 2 - 8, basketY + 20);
  ctx.lineTo(basketX + C.basketWidth / 2, basketY - 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Weave pattern on basket
  ctx.strokeStyle = '#795548';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(basketX - C.basketWidth / 2 + 10, basketY + 2 + i * 6);
    ctx.lineTo(basketX + C.basketWidth / 2 - 10, basketY + 2 + i * 6);
    ctx.stroke();
  }

  // Caught eggs in basket
  const caughtShow = Math.min(s.eggsCompleted, 5);
  for (let i = 0; i < caughtShow; i++) {
    ctx.font = '12px serif';
    ctx.fillText('\u{1F95A}', basketX - 15 + i * 8, basketY + 12);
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
