import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLauferState, resetLauferState, pauseLauferState,
  triggerLauferJump, triggerLauferDuck, updateLauferState,
} from '../src/game/simulation/systems/lauferSystem.ts';
import { MAX_BROKEN, TOTAL_EGGS } from '../src/game/simulation/rules.ts';

// A playing run with no random spawns: tests place their own obstacles.
function run() {
  const state = createLauferState();
  resetLauferState(state);
  state.nextObstacleMs = Infinity;
  return state;
}

// An obstacle already overlapping the runner.
function place(state, type) {
  state.obstacles.push({ id: state.nextObstacleId++, type, xNorm: 0.2, widthNorm: 0.09, passed: false, judged: false });
}

test('a run uses the shared egg and break limits', () => {
  const state = createLauferState();
  assert.equal(state.totalEggs, TOTAL_EGGS);
  assert.equal(state.maxBroken, MAX_BROKEN);
});

test('standing into a hay bale costs momentum and an egg', () => {
  const state = run();
  place(state, 'low');
  updateLauferState(state, 16);
  assert.equal(state.eggsBroken, 1);
  assert.equal(state.momentum, 0.85);
  assert.ok(state.hitCooldown > 0);
});

test('jumping clears a hay bale and ducking clears a banner', () => {
  const jumper = run();
  triggerLauferJump(jumper);
  updateLauferState(jumper, 100);
  place(jumper, 'low');
  updateLauferState(jumper, 16);
  assert.equal(jumper.eggsBroken, 0);

  const ducker = run();
  triggerLauferDuck(ducker);
  place(ducker, 'high');
  updateLauferState(ducker, 16);
  assert.equal(ducker.eggsBroken, 0);
});

test('the runner cannot jump while ducking or duck while jumping', () => {
  const state = run();
  triggerLauferDuck(state);
  triggerLauferJump(state);
  assert.equal(state.jumping, false);

  const air = run();
  triggerLauferJump(air);
  triggerLauferDuck(air);
  assert.equal(air.ducking, false);
});

test('a second hit inside the cooldown is not counted', () => {
  const state = run();
  place(state, 'low');
  updateLauferState(state, 16);
  place(state, 'low');
  updateLauferState(state, 16);
  assert.equal(state.eggsBroken, 1);
});

test('reaching the end of the track wins, running out of time loses', () => {
  const finisher = run();
  finisher.distance = finisher.trackLength - 1;
  updateLauferState(finisher, 100);
  assert.equal(finisher.status, 'won');

  const late = run();
  late.timeRemaining = 0.01;
  updateLauferState(late, 100);
  assert.equal(late.status, 'lost');
});

test('a paused run does not move', () => {
  const state = run();
  pauseLauferState(state);
  updateLauferState(state, 1000);
  assert.equal(state.distance, 0);
});
