import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluatePairs, matchRecords } from '../matcher.js';

const a = { nid: '1001', phone: '01711111111', full_name: 'Rahima Begum', dob: '1990-05-12' };

test('likely duplicate', () => {
  const out = matchRecords(a, { nid: '1001', phone: '+8801711111111', full_name: 'Begum Rahima', dob: '1990-05-12' });
  assert.equal(out.decision, 'LIKELY_DUPLICATE');
  assert.equal(out.match_score, 1);
});

test('review conflict on NID match with DOB conflict', () => {
  const out = matchRecords(a, { nid: '1001', phone: '01899999999', full_name: 'Rahima Begum', dob: '1991-01-01' });
  assert.equal(out.decision, 'REVIEW_CONFLICT');
});

test('distinct records', () => {
  const out = matchRecords(a, { nid: '1002', phone: '01722222222', full_name: 'Karim Uddin', dob: '1985-03-10' });
  assert.equal(out.decision, 'DISTINCT');
});

test('evaluate pairs precision/recall/f1', () => {
  const out = evaluatePairs([
    [a, { nid: '1001', phone: '+8801711111111', full_name: 'Begum Rahima', dob: '1990-05-12' }, 1],
    [a, { nid: '1002', phone: '01722222222', full_name: 'Karim Uddin', dob: '1985-03-10' }, 0],
  ]);
  assert.equal(out.precision, 1);
  assert.equal(out.recall, 1);
  assert.equal(out.f1, 1);
});
