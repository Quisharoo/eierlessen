import './styles.css';
import type { GameMode, GameRuntimeState } from './game/simulation/state';
import {
  createEierleserState,
  pauseEierleserState,
  resetEierleserState,
  resumeEierleserState,
} from './game/simulation/systems/eierleserSystem';
import {
  createFangerState,
  pauseFangerState,
  resetFangerState,
  resumeFangerState,
} from './game/simulation/systems/fangerSystem';
import {
  createLauferState,
  pauseLauferState,
  resetLauferState,
  resumeLauferState,
} from './game/simulation/systems/lauferSystem';
import { createGame } from './phaser/createGame';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App container not found');
}

const states = {
  fanger: createFangerState(),
  laufer: createLauferState(),
  eierleser: createEierleserState(),
};

let activeMode: GameMode | null = null;

app.innerHTML = `
  <div class="shell">
    <div id="game" class="game-layer"></div>
    <section id="menu" class="screen">
      <div class="card card-wide">
        <span class="eyebrow">Kiebingen</span>
        <h1 class="title">Eierlesen</h1>
        <p class="subtitle">A village game of speed, eggs, and timing. Beat the course as the Laufer, feed the basket as the Eierleser, or hold the line as the Fanger.</p>
        <div class="mode-grid">
          <button id="play-laufer" class="mode-card">
            <strong>Laufer</strong>
            <span>Sprint the course, dodge the obstacles, and reach the line before the egg team finishes.</span>
          </button>
          <button id="play-eierleser" class="mode-card">
            <strong>Eierleser</strong>
            <span>Throw egg after egg into the moving basket. Find the arc, settle the power, and build a streak.</span>
          </button>
          <button id="play-fanger" class="mode-card">
            <strong>Fanger</strong>
            <span>Move under each falling egg, catch it cleanly, and stop the break count from piling up.</span>
          </button>
        </div>
        <div class="chips">
          <span>96 eggs</span>
          <span>3 roles</span>
          <span>One village duel</span>
        </div>
      </div>
    </section>
    <section id="hud" class="hud hidden">
      <div class="hud-row">
        <div class="hud-title" id="hud-title">Village Role</div>
        <div class="hud-actions">
          <button id="pause-button" class="ghost">Pause</button>
        </div>
      </div>
      <div class="hud-row">
        <div class="hud-timer" id="time">52.0s</div>
        <div class="hud-stats">
          <span id="primary-stat">Score 0</span>
          <span id="secondary-stat">Combo 0</span>
          <span id="tertiary-stat">Pressure 0</span>
        </div>
      </div>
      <div class="bars">
        <div class="bar bar-player"><span id="player-progress" style="width:0%"></span></div>
        <div class="bar bar-danger"><span id="danger-progress" style="width:0%"></span></div>
      </div>
      <div class="callout" id="callout">Choose a role.</div>
    </section>
    <section id="end" class="end-screen hidden">
      <div class="card">
        <span class="eyebrow">Run Complete</span>
        <h2 id="end-title" class="title" style="font-size:2.2rem">Victory</h2>
        <p id="end-subtitle" class="subtitle"></p>
        <div class="chips">
          <span id="end-medal">Medal Bronze</span>
          <span id="end-score">Score 0</span>
          <span id="end-combo">Best combo 0</span>
          <span id="end-summary">0 clean plays</span>
        </div>
        <div class="stack">
          <button id="again-button" class="button">Play Again</button>
          <button id="menu-button" class="ghost">Back to Menu</button>
        </div>
      </div>
    </section>
  </div>
`;

const menu = must<HTMLDivElement>('#menu');
const hud = must<HTMLDivElement>('#hud');
const end = must<HTMLDivElement>('#end');
const playLauferButton = must<HTMLButtonElement>('#play-laufer');
const playEierleserButton = must<HTMLButtonElement>('#play-eierleser');
const playFangerButton = must<HTMLButtonElement>('#play-fanger');
const pauseButton = must<HTMLButtonElement>('#pause-button');
const againButton = must<HTMLButtonElement>('#again-button');
const menuButton = must<HTMLButtonElement>('#menu-button');

const ui = {
  title: must<HTMLDivElement>('#hud-title'),
  time: must<HTMLDivElement>('#time'),
  primary: must<HTMLSpanElement>('#primary-stat'),
  secondary: must<HTMLSpanElement>('#secondary-stat'),
  tertiary: must<HTMLSpanElement>('#tertiary-stat'),
  playerProgress: must<HTMLSpanElement>('#player-progress'),
  dangerProgress: must<HTMLSpanElement>('#danger-progress'),
  callout: must<HTMLDivElement>('#callout'),
  endTitle: must<HTMLHeadingElement>('#end-title'),
  endSubtitle: must<HTMLParagraphElement>('#end-subtitle'),
  endMedal: must<HTMLSpanElement>('#end-medal'),
  endScore: must<HTMLSpanElement>('#end-score'),
  endCombo: must<HTMLSpanElement>('#end-combo'),
  endSummary: must<HTMLSpanElement>('#end-summary'),
};

const game = createGame('game', states, {
  onFrame: updateHud,
  onFinish: showEnd,
});

playLauferButton.addEventListener('click', () => startGame('laufer'));
playEierleserButton.addEventListener('click', () => startGame('eierleser'));
playFangerButton.addEventListener('click', () => startGame('fanger'));
againButton.addEventListener('click', () => {
  if (activeMode) startGame(activeMode);
});
menuButton.addEventListener('click', backToMenu);
pauseButton.addEventListener('click', togglePause);

function startGame(mode: GameMode) {
  activeMode = mode;
  if (mode === 'fanger') {
    resetFangerState(states.fanger);
    game.scene.stop('laufer');
    game.scene.stop('eierleser');
    game.scene.start('fanger');
  } else if (mode === 'laufer') {
    resetLauferState(states.laufer);
    game.scene.stop('fanger');
    game.scene.stop('eierleser');
    game.scene.start('laufer');
  } else {
    resetEierleserState(states.eierleser);
    game.scene.stop('fanger');
    game.scene.stop('laufer');
    game.scene.start('eierleser');
  }
  menu.classList.add('hidden');
  end.classList.add('hidden');
  hud.classList.remove('hidden');
  pauseButton.textContent = 'Pause';
  updateHud(getActiveState());
}

function backToMenu() {
  if (activeMode === 'fanger') states.fanger.status = 'menu';
  if (activeMode === 'laufer') states.laufer.status = 'menu';
  if (activeMode === 'eierleser') states.eierleser.status = 'menu';
  hud.classList.add('hidden');
  end.classList.add('hidden');
  menu.classList.remove('hidden');
  game.scene.stop('fanger');
  game.scene.stop('laufer');
  game.scene.stop('eierleser');
}

function togglePause() {
  const state = getActiveState();
  if (!state) return;

  if (state.status === 'playing') {
    if (state.mode === 'fanger') {
      pauseFangerState(state);
      state.callout = 'Paused. Catch breath, then resume.';
    } else if (state.mode === 'laufer') {
      pauseLauferState(state);
      state.callout = 'Paused. Restart the rhythm when ready.';
    } else {
      pauseEierleserState(state);
      state.callout = 'Paused. Recenter the arc when ready.';
    }
    pauseButton.textContent = 'Resume';
    updateHud(state);
  } else if (state.status === 'paused') {
    if (state.mode === 'fanger') {
      resumeFangerState(state);
      state.callout = 'Slide under the shadow, then hold.';
    } else if (state.mode === 'laufer') {
      resumeLauferState(state);
      state.callout = 'Jump the hay bales. Duck the banners.';
    } else {
      resumeEierleserState(state);
      state.callout = 'Drag for a medium arc into the catcher halo.';
    }
    pauseButton.textContent = 'Pause';
    updateHud(state);
  }
}

function updateHud(current: GameRuntimeState) {
  ui.time.textContent = `${current.timeRemaining.toFixed(1)}s`;
  ui.callout.textContent = current.callout;

  if (current.mode === 'fanger') {
    ui.title.textContent = 'Fanger Remaster';
    ui.primary.textContent = `Eggs ${current.eggsCompleted}/${current.totalEggs}`;
    ui.secondary.textContent = `Combo ${current.combo}`;
    ui.tertiary.textContent = `Broken ${current.eggsBroken}/${current.maxBroken}`;
    ui.playerProgress.style.width = `${(current.eggsCompleted / current.totalEggs) * 100}%`;
    ui.dangerProgress.style.width = `${(current.eggsBroken / current.maxBroken) * 100}%`;
    return;
  }

  if (current.mode === 'laufer') {
    ui.title.textContent = 'Laufer Remaster';
    ui.primary.textContent = `Distance ${Math.max(0, current.trackLength - current.distance).toFixed(0)}m`;
    ui.secondary.textContent = `Combo ${current.dodgeCombo}`;
    ui.tertiary.textContent = `Speed ${(current.momentum * 100).toFixed(0)}%`;
    ui.playerProgress.style.width = `${(current.distance / current.trackLength) * 100}%`;
    ui.dangerProgress.style.width = `${(current.eggsBroken / current.maxBroken) * 100}%`;
    return;
  }

  ui.title.textContent = 'Eierleser Remaster';
  ui.primary.textContent = `Caught ${current.eggsCompleted}/${current.totalEggs}`;
  ui.secondary.textContent = `Streak ${current.streak}`;
  ui.tertiary.textContent = `Score ${current.score}`;
  ui.playerProgress.style.width = `${(current.eggsCompleted / current.totalEggs) * 100}%`;
  ui.dangerProgress.style.width = `${(current.eggsBroken / current.maxBroken) * 100}%`;
}

function showEnd(current: GameRuntimeState) {
  hud.classList.add('hidden');
  end.classList.remove('hidden');

  if (current.mode === 'fanger') {
    const medal = medalForFanger(current);
    ui.endTitle.textContent = current.status === 'won' ? 'Village Saved' : 'Too Many Broken Eggs';
    ui.endSubtitle.textContent =
      current.status === 'won'
        ? 'The basket held. The lane reads paid off.'
        : 'The remaster has teeth now. Move earlier and respect the pattern.';
    ui.endMedal.textContent = `${medal.icon} ${medal.label}`;
    ui.endMedal.dataset.medal = medal.tier;
    ui.endScore.textContent = `Score ${current.score}`;
    ui.endCombo.textContent = `Best combo ${current.bestCombo}`;
    ui.endSummary.textContent = `${current.eggsCompleted} eggs caught`;
    return;
  }

  if (current.mode === 'laufer') {
    const medal = medalForLaufer(current);
    ui.endTitle.textContent = current.status === 'won' ? 'Runner Through' : 'Egg Team Wins';
    ui.endSubtitle.textContent =
      current.status === 'won'
        ? 'You kept momentum, chained dodges, and broke the field.'
        : 'The route was there. Timing and pace still need work.';
    ui.endMedal.textContent = `${medal.icon} ${medal.label}`;
    ui.endMedal.dataset.medal = medal.tier;
    ui.endScore.textContent = `Score ${current.score}`;
    ui.endCombo.textContent = `Best combo ${current.bestCombo}`;
    ui.endSummary.textContent = `${Math.max(0, current.trackLength - current.distance).toFixed(0)}m short`;
    return;
  }

  const medal = medalForEierleser(current);
  ui.endTitle.textContent = current.status === 'won' ? 'Cart Loaded' : 'Too Many Broken Throws';
  ui.endSubtitle.textContent =
    current.status === 'won'
      ? 'You found the rhythm and fed the catcher clean arcs.'
      : 'The lane was there. Tighten the lead and settle the power band.';
  ui.endMedal.textContent = `${medal.icon} ${medal.label}`;
  ui.endMedal.dataset.medal = medal.tier;
  ui.endScore.textContent = `Score ${current.score}`;
  ui.endCombo.textContent = `Best streak ${current.bestStreak}`;
  ui.endSummary.textContent = `${current.eggsCompleted} eggs landed`;
}

function getActiveState() {
  if (!activeMode) return null;
  return states[activeMode];
}

function must<T extends Element>(selector: string) {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Missing node: ${selector}`);
  return node;
}

function medalForFanger(state: Extract<GameRuntimeState, { mode: 'fanger' }>) {
  if (state.status === 'won' && state.eggsBroken <= 2) return { tier: 'gold', icon: '🏆', label: 'Medal Gold' };
  if (state.status === 'won' && state.eggsBroken <= 5) return { tier: 'silver', icon: '🥈', label: 'Medal Silver' };
  if (state.status === 'won') return { tier: 'bronze', icon: '🥉', label: 'Medal Bronze' };
  return { tier: 'ash', icon: '⚪', label: 'Needs Practice' };
}

function medalForLaufer(state: Extract<GameRuntimeState, { mode: 'laufer' }>) {
  if (state.status === 'won' && state.bestCombo >= 6) return { tier: 'gold', icon: '🏆', label: 'Medal Gold' };
  if (state.status === 'won' && state.bestCombo >= 3) return { tier: 'silver', icon: '🥈', label: 'Medal Silver' };
  if (state.status === 'won') return { tier: 'bronze', icon: '🥉', label: 'Medal Bronze' };
  return { tier: 'ash', icon: '⚪', label: 'Needs Practice' };
}

function medalForEierleser(state: Extract<GameRuntimeState, { mode: 'eierleser' }>) {
  if (state.status === 'won' && state.bestStreak >= 8) return { tier: 'gold', icon: '🏆', label: 'Medal Gold' };
  if (state.status === 'won' && state.bestStreak >= 4) return { tier: 'silver', icon: '🥈', label: 'Medal Silver' };
  if (state.status === 'won') return { tier: 'bronze', icon: '🥉', label: 'Medal Bronze' };
  return { tier: 'ash', icon: '⚪', label: 'Needs Practice' };
}
