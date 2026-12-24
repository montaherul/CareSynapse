import { scoreNews2 } from '../../../ai/news2.js';
import { rankHospitals } from '../../../ai/ranking.js';
import { evaluateAndForecast } from '../../../ai/forecast.js';
import { evaluatePairs, matchRecords } from '../../../ai/matcher.js';
import { dischargeLikelihoodScore, waitingTimeBand } from '../../../ai/stretch.js';
import { predictReadmission } from '../../../ai/readmission.js';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function scoreNews2ForVitals(vitals) {
  if (!isObject(vitals)) throw new HttpError(400, 'vitals object is required.');
  return scoreNews2(vitals);
}

export function rankHospitalsForRequest(hospitals, requiredSpecialty) {
  if (!Array.isArray(hospitals)) throw new HttpError(400, 'hospitals array is required.');
  return rankHospitals(hospitals, requiredSpecialty || '');
}

export function forecastForSeries(series, options = {}) {
  if (!Array.isArray(series) || series.some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    throw new HttpError(400, 'series must be an array of numbers.');
  }
  return evaluateAndForecast(series, options);
}

export function matchForRecords(recordA, recordB) {
  if (!isObject(recordA) || !isObject(recordB)) {
    throw new HttpError(400, 'recordA and recordB objects are required.');
  }
  return matchRecords(recordA, recordB);
}

export function evaluatePairsForRequest(pairs, threshold) {
  if (!Array.isArray(pairs)) throw new HttpError(400, 'pairs array is required.');
  return evaluatePairs(pairs, threshold ?? 0.7);
}

export function waitingBandForRequest(input = {}) {
  const queueLength = input.queueLength ?? input.queue_length;
  const availableBeds = input.availableBeds ?? input.available_beds;
  const activeDoctors = input.activeDoctors ?? input.active_doctors;
  if ([queueLength, availableBeds, activeDoctors].some((v) => typeof v !== 'number')) {
    throw new HttpError(400, 'queueLength, availableBeds and activeDoctors numbers are required.');
  }
  return waitingTimeBand(queueLength, availableBeds, activeDoctors, input.news2Tier ?? input.news2_tier ?? 'LOW');
}

export function dischargeLikelihoodForRequest(input = {}) {
  const score = input.news2TotalScore ?? input.news2_total_score;
  const missing = input.missingVitalsCount ?? input.missing_vitals_count;
  if (typeof score !== 'number' || typeof missing !== 'number') {
    throw new HttpError(400, 'news2TotalScore and missingVitalsCount numbers are required.');
  }
  return dischargeLikelihoodScore(
    score,
    missing,
    input.priorAdmissions6m ?? input.prior_admissions_6m ?? 0,
    input.lengthOfStayDays ?? input.length_of_stay_days ?? 2,
  );
}

export function readmissionForFeatures(features) {
  if (!isObject(features)) throw new HttpError(400, 'features object is required.');
  return predictReadmission(features);
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  return { status: 500, message: 'Internal server error.' };
}
