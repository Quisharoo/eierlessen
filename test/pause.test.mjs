import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEierleserState, resetEierleserState, pauseEierleserState,
  resumeEierleserState, beginEierleserDrag, updateEierleserDrag, releaseEierleserDrag,
} from '../src/game/simulation/systems/eierleserSystem.ts';

test('a pointer released after pausing cannot spend an egg', () => {
  const state = createEierleserState();
  resetEierleserState(state);
  const aim = () => {
    assert.equal(beginEierleserDrag(state, state.currentEggX, state.currentEggY), true);
    updateEierleserDrag(state, state.currentEggX, state.currentEggY - 0.2);
  };
  aim();
  pauseEierleserState(state);
  releaseEierleserDrag(state);
  assert.equal(state.flyingEggs.length, 0);
  assert.equal(state.eggReady, true);
  resumeEierleserState(state);
  releaseEierleserDrag(state);
  assert.equal(state.flyingEggs.length, 0);
  aim();
  releaseEierleserDrag(state);
  assert.equal(state.flyingEggs.length, 1);
});
