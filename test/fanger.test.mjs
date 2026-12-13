import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createFangerState, resetFangerState, pauseFangerState, resumeFangerState,
  setFangerTarget, updateFangerState,
} from '../src/game/simulation/systems/fangerSystem.ts';
import { MAX_BROKEN, TOTAL_EGGS } from '../src/game/simulation/rules.ts';

// A playing run with no random spawns: tests drop their own eggs.
function run() {
  const state = createFangerState();
  resetFangerState(state);
  state.nextEggTimerMs = Infinity;
  return state;
}

function drop(state, xNorm) {
  state.eggs.push({ id: state.nextEggId++, laneIndex: 2, xNorm, yNorm: 0.83, vx: 0, vy: 0.5, rotation: 0, resolved: false });
}

test('a run uses the shared egg and break limits', () => {
  const state = createFangerState();
  assert.equal(state.totalEggs, TOTAL_EGGS);
  assert.equal(state.maxBroken, MAX_BROKEN);
});

test('an egg landing over the basket is caught, one beside it breaks', () => {
  const state = run();
  drop(state, state.basketX);
  updateFangerState(state, 100);
  assert.equal(state.eggsCompleted, 1);
  assert.equal(state.combo, 1);
  assert.equal(state.eggsBroken, 0);

  drop(state, state.basketX + 0.3);
  updateFangerState(state, 100);
  assert.equal(state.eggsBroken, 1);
  assert.equal(state.combo, 0);
});

test('the basket target is kept on the field', () => {
  const state = run();
  setFangerTarget(state, -1);
  assert.equal(state.targetX, 0.1);
  setFangerTarget(state, 2);
  assert.equal(state.targetX, 0.9);
});

test('one break past the limit loses the run', () => {
  const state = run();
  state.eggsBroken = MAX_BROKEN;
  updateFangerState(state, 16);
  assert.equal(state.status, 'playing');
  drop(state, state.basketX + 0.3);
  updateFangerState(state, 100);
  assert.equal(state.status, 'lost');
});

test('when time runs out, enough catches win and too few lose', () => {
  const enough = run();
  enough.eggsCompleted = TOTAL_EGGS - MAX_BROKEN;
  enough.timeRemaining = 0.01;
  updateFangerState(enough, 100);
  assert.equal(enough.status, 'won');

  const short = run();
  short.eggsCompleted = TOTAL_EGGS - MAX_BROKEN - 1;
  short.timeRemaining = 0.01;
  updateFangerState(short, 100);
  assert.equal(short.status, 'lost');
});

test('a paused run does not move time or eggs', () => {
  const state = run();
  drop(state, state.basketX);
  pauseFangerState(state);
  const time = state.timeRemaining;
  updateFangerState(state, 1000);
  assert.equal(state.timeRemaining, time);
  assert.equal(state.eggsCompleted, 0);
  resumeFangerState(state);
  updateFangerState(state, 100);
  assert.equal(state.eggsCompleted, 1);
});
