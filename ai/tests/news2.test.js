import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreNews2 } from '../news2.js';

const normal = {
  respiration_rate: 16, spo2: 97, supplemental_o2: false,
  systolic_bp: 120, heart_rate: 80, consciousness: 'A', temperature_c: 36.8,
};

test('low risk', () => {
  const out = scoreNews2(normal);
  assert.equal(out.totalScore, 0);
  assert.equal(out.riskTier, 'LOW');
  assert.equal(out.band, 'low');
});

test('single parameter 3', () => {
  const out = scoreNews2({ ...normal, respiration_rate: 26 });
  assert.equal(out.singleParameter3, true);
  assert.equal(out.riskTier, 'LOW_MEDIUM');
  assert.equal(out.band, 'low_medium');
});

test('medium risk', () => {
  const out = scoreNews2({
    respiration_rate: 22, spo2: 93, supplemental_o2: false,
    systolic_bp: 105, heart_rate: 85, consciousness: 'A', temperature_c: 37.2,
  });
  assert.equal(out.totalScore, 5);
  assert.equal(out.riskTier, 'MEDIUM');
});

test('high risk', () => {
  const out = scoreNews2({
    respiration_rate: 30, spo2: 88, supplemental_o2: true,
    systolic_bp: 85, heart_rate: 135, consciousness: 'V', temperature_c: 39.5,
  });
  assert.equal(out.riskTier, 'HIGH');
});

test('missing vital', () => {
  const { spo2, ...rest } = normal;
  const out = scoreNews2(rest);
  assert.equal(out.riskTier, 'INCOMPLETE_DATA');
  assert.equal(out.band, 'incomplete');
  assert.deepEqual(out.missingVitals, ['spo2']);
});

test('accepts DB field names', () => {
  const out = scoreNews2({
    respiratory_rate: 16, spo2: 97, on_oxygen: false,
    systolic_bp: 120, pulse: 80, consciousness: 'alert', temperature_c: 36.8,
  });
  assert.equal(out.riskTier, 'LOW');
  assert.equal(out.missingVitals.length, 0);
});
