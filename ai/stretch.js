// Pure stretch helpers (ported from ml/stretch.py). Advisory/heuristic only.

const round1 = (v) => Math.round(v * 10) / 10;

export function waitingTimeBand(queueLength, availableBeds, activeDoctors, news2Tier = 'LOW') {
  const q = Math.max(0, Math.trunc(Number(queueLength) || 0));
  const beds = Math.max(0, Math.trunc(Number(availableBeds) || 0));
  const docs = Math.max(1, Math.trunc(Number(activeDoctors) || 0));
  const tier = String(news2Tier || 'LOW').trim().toUpperCase();

  let base = (q * 12) / docs;
  if (beds === 0) base += 20;
  else if (beds <= 2) base += 8;

  const tierFactors = { HIGH: 0.25, MEDIUM: 0.75, LOW_MEDIUM: 0.85, INCOMPLETE_DATA: 1.0, LOW: 1.15 };
  const medianMin = round1(Math.max(5, base * (tierFactors[tier] ?? 1.0)));

  return {
    low_minutes: round1(Math.max(1, medianMin * 0.7)),
    median_minutes: medianMin,
    high_minutes: round1(medianMin * 1.45),
    news2_tier: tier,
    label: 'simulated_advisory_band',
  };
}

export function dischargeLikelihoodScore(
  news2TotalScore,
  missingVitalsCount,
  priorAdmissions6m = 0,
  lengthOfStayDays = 2,
) {
  let score = 0.82;
  const reasons = [];

  if (news2TotalScore >= 7) {
    score -= 0.55;
    reasons.push('High NEWS2 score');
  } else if (news2TotalScore >= 5) {
    score -= 0.3;
    reasons.push('Medium NEWS2 score');
  } else if (news2TotalScore >= 3) {
    score -= 0.12;
    reasons.push('Elevated NEWS2 parameter');
  }

  if (missingVitalsCount > 0) {
    score -= Math.min(0.35, 0.12 * missingVitalsCount);
    reasons.push(`${missingVitalsCount} missing vital(s)`);
  }
  if (priorAdmissions6m >= 2) {
    score -= 0.1;
    reasons.push('Frequent recent readmissions');
  }
  if (lengthOfStayDays >= 5) {
    score -= 0.05;
    reasons.push('Extended stay');
  }

  return {
    discharge_likelihood: Math.round(Math.max(0, Math.min(1, score)) * 1000) / 1000,
    confidence: missingVitalsCount > 0 ? 'LOW' : 'MEDIUM',
    reasons: reasons.length ? reasons : ['Stable baseline inputs'],
    label: 'simulated_advisory_score',
  };
}
