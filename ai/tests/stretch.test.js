import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dischargeLikelihoodScore, waitingTimeBand } from '../stretch.js';

test('waiting band: high priority shorter than low', () => {
  const high = waitingTimeBand(7, 6, 3, 'HIGH');
  const low = waitingTimeBand(7, 6, 3, 'LOW');
  assert.ok(high.median_minutes < low.median_minutes);
});

test('discharge likelihood penalizes missing vitals', () => {
  const clean = dischargeLikelihoodScore(0, 0);
  const missing = dischargeLikelihoodScore(0, 2);
  assert.ok(missing.discharge_likelihood < clean.discharge_likelihood);
  assert.equal(missing.confidence, 'LOW');
});
