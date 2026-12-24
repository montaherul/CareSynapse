import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  evaluateAndForecast,
  linearRegressionForecast,
  movingAverageForecast,
  seasonalNaiveForecast,
} from '../forecast.js';

test('seasonal naive repeats last season', () => {
  assert.deepEqual(seasonalNaiveForecast([1, 2, 3, 4, 5, 6, 7, 8], 3, 7), [2, 3, 4]);
});

test('moving average is flat', () => {
  assert.deepEqual(movingAverageForecast([10, 20, 30], 2, 3), [20, 20]);
});

test('linear regression extrapolates upward trend', () => {
  const out = linearRegressionForecast([10, 20, 30, 40], 2);
  assert.ok(out[0] > 40);
});

test('evaluate picks best model by 14-day holdout MAE with surge alert', () => {
  const series = Array.from({ length: 35 }, (_, i) => 40 + (i % 7) * 2 + (i >= 28 ? 18 : 0));
  const out = evaluateAndForecast(series, { horizon: 7, holdoutDays: 14 });
  assert.equal(out.best_model, 'seasonal_naive');
  assert.equal(out.mae_by_model.seasonal_naive, 9);
  assert.equal(out.surge_alert, true);
  assert.equal(out.forecast.length, 7);
});
