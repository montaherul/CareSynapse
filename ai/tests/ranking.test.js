import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankHospitals } from '../ranking.js';

test('ranks specialty-matching hospital first with breakdown', () => {
  const out = rankHospitals([
    { id: 'H1', name: 'Dhaka Central General', specialties: ['cardiology', 'medicine'], available_beds: 6, travel_minutes: 18, queue_length: 7, doctor_available: true, forecast_load_pct: 65 },
    { id: 'H2', name: 'Metro Care Clinic', specialties: ['medicine'], available_beds: 2, travel_minutes: 12, queue_length: 14, doctor_available: false, forecast_load_pct: 85 },
  ], 'cardiology');
  assert.equal(out[0].hospital_id, 'H1');
  assert.equal(out[0].total_score, 74.25);
  assert.equal(out[0].breakdown.specialty, 0.25);
});
