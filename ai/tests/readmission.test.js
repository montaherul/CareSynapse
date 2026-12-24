import assert from 'node:assert/strict';
import { test } from 'node:test';
import { predictReadmission } from '../readmission.js';

// Expected probabilities computed with the original sklearn 1.6.1 Pipeline.
const CASES = [
  [{ age: 65, gender: 'Female', blood_pressure: '120/80', cholesterol: 200, bmi: 27.5, diabetes: 'Yes', hypertension: 'Yes', medication_count: 4, length_of_stay: 6, discharge_destination: 'Home' }, 0.4798],
  [{ age: 45, gender: 'Male', blood_pressure: '110/70', cholesterol: 180, bmi: 23.0, diabetes: 'No', hypertension: 'No', medication_count: 1, length_of_stay: 2, discharge_destination: 'Home' }, 0.4597],
  [{ age: 80, gender: 'Male', blood_pressure: '160/100', cholesterol: 260, bmi: 31.0, diabetes: 'Yes', hypertension: 'Yes', medication_count: 8, length_of_stay: 14, discharge_destination: 'Rehabilitation' }, 0.5117],
  [{ age: null, gender: 'Female', blood_pressure: null, cholesterol: null, bmi: null, diabetes: null, hypertension: 'No', medication_count: null, length_of_stay: null, discharge_destination: null }, 0.4299],
];

test('JS inference matches sklearn probabilities', () => {
  for (const [features, expected] of CASES) {
    const out = predictReadmission(features);
    assert.ok(
      Math.abs(out.readmission_probability - expected) < 0.002,
      `expected ~${expected}, got ${out.readmission_probability}`,
    );
    assert.equal(out.threshold, 0.5294);
  }
});
