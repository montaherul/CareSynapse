// Pure NEWS2 clinical rule (ported from ml/news2.py). Triage support only — not a diagnosis.
// Accepts DB field names (respiratory_rate, pulse, on_oxygen, consciousness alert/...) and
// the original Python keys (respiration_rate, heart_rate, supplemental_o2, "A"/"CVPU").

const BAND_BY_TIER = {
  LOW: 'low',
  LOW_MEDIUM: 'low_medium',
  MEDIUM: 'medium',
  HIGH: 'high',
  INCOMPLETE_DATA: 'incomplete',
};

function pick(vitals, ...keys) {
  for (const key of keys) {
    if (vitals[key] !== undefined && vitals[key] !== null) return vitals[key];
  }
  return null;
}

function scoreRange(value, bands) {
  for (const [max, score] of bands) {
    if (value <= max) return score;
  }
  return bands[bands.length - 1][1];
}

export function scoreNews2(vitals = {}) {
  const reasons = [];
  const missingVitals = [];
  const componentScores = {};

  const rr = pick(vitals, 'respiration_rate', 'respiratory_rate');
  const spo2 = pick(vitals, 'spo2', 'spO2');
  const onOxygen = Boolean(pick(vitals, 'supplemental_o2', 'on_oxygen', 'supplementalO2') ?? false);
  const sbp = pick(vitals, 'systolic_bp');
  const hr = pick(vitals, 'heart_rate', 'pulse');
  const temp = pick(vitals, 'temperature_c', 'temperature');
  const consciousnessRaw = pick(vitals, 'consciousness');

  if (rr === null) missingVitals.push('respiration_rate');
  else {
    componentScores.respiration_rate = scoreRange(rr, [[8, 3], [11, 1], [20, 0], [24, 2], [Infinity, 3]]);
    if (rr <= 8 || rr > 24) reasons.push(`Critical ${rr <= 8 ? 'low' : 'high'} respiration rate (${rr}/min)`);
    else if (rr > 20) reasons.push(`Elevated respiration rate (${rr}/min)`);
  }

  if (spo2 === null) missingVitals.push('spo2');
  else {
    componentScores.spo2 = scoreRange(spo2, [[91, 3], [93, 2], [95, 1], [Infinity, 0]]);
    if (spo2 <= 91) reasons.push(`Critical low SpO2 (${spo2}%)`);
    else if (spo2 <= 93) reasons.push(`Low SpO2 (${spo2}%)`);
  }

  componentScores.supplemental_o2 = onOxygen ? 2 : 0;
  if (onOxygen) reasons.push('Patient on supplemental oxygen');

  if (sbp === null) missingVitals.push('systolic_bp');
  else {
    componentScores.systolic_bp = scoreRange(sbp, [[90, 3], [100, 2], [110, 1], [219, 0], [Infinity, 3]]);
    if (sbp <= 90 || sbp > 219) reasons.push(`Critical ${sbp <= 90 ? 'low' : 'high'} systolic BP (${sbp} mmHg)`);
    else if (sbp <= 100) reasons.push(`Low systolic BP (${sbp} mmHg)`);
  }

  if (hr === null) missingVitals.push('heart_rate');
  else {
    componentScores.heart_rate = scoreRange(hr, [[40, 3], [50, 1], [90, 0], [110, 1], [130, 2], [Infinity, 3]]);
    if (hr <= 40 || hr > 130) reasons.push(`Critical ${hr <= 40 ? 'low' : 'high'} heart rate (${hr} bpm)`);
    else if (hr > 110) reasons.push(`Elevated heart rate (${hr} bpm)`);
  }

  const consciousness = consciousnessRaw === null ? '' : String(consciousnessRaw).trim();
  if (!consciousness) missingVitals.push('consciousness');
  else if (consciousness.toUpperCase() === 'A' || consciousness.toLowerCase() === 'alert') {
    componentScores.consciousness = 0;
  } else {
    componentScores.consciousness = 3;
    reasons.push(`Altered consciousness (${consciousness.toUpperCase()})`);
  }

  if (temp === null) missingVitals.push('temperature_c');
  else {
    componentScores.temperature_c = scoreRange(temp, [[35.0, 3], [36.0, 1], [38.0, 0], [39.0, 1], [Infinity, 2]]);
    if (temp <= 35.0) reasons.push(`Hypothermia (${temp}°C)`);
    else if (temp > 39.0) reasons.push(`High fever (${temp}°C)`);
  }

  const totalScore = Object.values(componentScores).reduce((sum, v) => sum + v, 0);
  const hasSingle3 = Object.values(componentScores).some((v) => v === 3);

  let riskTier;
  if (missingVitals.length > 0) {
    riskTier = 'INCOMPLETE_DATA';
    reasons.push(`Missing vitals: ${missingVitals.join(', ')}`);
  } else if (totalScore >= 7) riskTier = 'HIGH';
  else if (totalScore >= 5) riskTier = 'MEDIUM';
  else if (hasSingle3) {
    riskTier = 'LOW_MEDIUM';
    reasons.push('Single parameter scored 3 — urgent clinical review recommended');
  } else riskTier = 'LOW';

  return {
    totalScore,
    total_score: totalScore,
    riskTier,
    risk_tier: riskTier,
    band: BAND_BY_TIER[riskTier],
    singleParameter3: hasSingle3,
    single_parameter_3: hasSingle3,
    componentScores,
    component_scores: componentScores,
    missingVitals,
    missing_vitals: missingVitals,
    reasons,
    disclaimer: 'Clinical rule (NEWS2) for triage support only; not a diagnosis.',
  };
}
