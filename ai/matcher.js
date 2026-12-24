// Pure duplicate-record matcher (ported from ml/matcher.py).
// Accepts DB fields (date_of_birth, phone_masked, nid_masked) and original keys (dob, phone, nid).

function normText(value) {
  if (!value) return '';
  return String(value).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
}

function normPhone(value) {
  if (!value) return '';
  let digits = String(value).replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length === 13) digits = digits.slice(3);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits;
}

function tokenJaccard(a, b) {
  const ta = new Set(a.split(/\s+/).filter(Boolean));
  const tb = new Set(b.split(/\s+/).filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  const intersection = [...ta].filter((t) => tb.has(t)).length;
  const union = new Set([...ta, ...tb]).size;
  return union ? intersection / union : 0;
}

const pick = (rec, ...keys) => {
  for (const key of keys) if (rec?.[key] !== undefined && rec?.[key] !== null) return rec[key];
  return null;
};

export function matchRecords(recA = {}, recB = {}) {
  const reasons = [];
  let weightedSum = 0;
  let totalWeight = 0;

  const idA = normText(pick(recA, 'nid', 'national_id', 'nid_masked'));
  const idB = normText(pick(recB, 'nid', 'national_id', 'nid_masked'));
  if (idA && idB) {
    totalWeight += 0.35;
    if (idA === idB) {
      weightedSum += 0.35;
      reasons.push('Exact ID match');
    } else reasons.push('ID mismatch');
  }

  const phA = normPhone(pick(recA, 'phone', 'phone_masked'));
  const phB = normPhone(pick(recB, 'phone', 'phone_masked'));
  if (phA && phB) {
    totalWeight += 0.25;
    if (phA === phB) {
      weightedSum += 0.25;
      reasons.push('Normalized phone match');
    }
  }

  const nameA = normText(pick(recA, 'full_name', 'name'));
  const nameB = normText(pick(recB, 'full_name', 'name'));
  if (nameA && nameB) {
    totalWeight += 0.25;
    const sim = tokenJaccard(nameA, nameB);
    weightedSum += 0.25 * sim;
    if (sim >= 0.5) reasons.push(`Name token similarity (${sim.toFixed(2)})`);
  }

  const dobA = String(pick(recA, 'dob', 'date_of_birth') || '').trim();
  const dobB = String(pick(recB, 'dob', 'date_of_birth') || '').trim();
  if (dobA && dobB) {
    totalWeight += 0.15;
    if (dobA === dobB) {
      weightedSum += 0.15;
      reasons.push('DOB exact match');
    } else reasons.push('DOB conflict');
  }

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10000) / 10000 : 0;

  const idMatched = Boolean(idA && idB && idA === idB);
  const idConflicted = Boolean(idA && idB && idA !== idB);
  const dobConflicted = Boolean(dobA && dobB && dobA !== dobB);

  let decision;
  if (score >= 0.8 && !(idConflicted || dobConflicted)) decision = 'LIKELY_DUPLICATE';
  else if (score >= 0.5 || (idMatched && (dobConflicted || phA !== phB))) decision = 'REVIEW_CONFLICT';
  else decision = 'DISTINCT';

  return { match_score: score, decision, reasons };
}

// pairs: [[recA, recB, label], ...]
export function evaluatePairs(pairs = [], threshold = 0.7) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const [a, b, label] of pairs) {
    const pred = matchRecords(a, b).match_score >= threshold ? 1 : 0;
    if (pred === 1 && label === 1) tp++;
    else if (pred === 1 && label === 0) fp++;
    else if (pred === 0 && label === 1) fn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const r4 = (v) => Math.round(v * 10000) / 10000;
  return { threshold, precision: r4(precision), recall: r4(recall), f1: r4(f1), tp, fp, fn };
}
