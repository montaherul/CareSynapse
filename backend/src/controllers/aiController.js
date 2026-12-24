import {
  dischargeLikelihoodForRequest,
  evaluatePairsForRequest,
  forecastForSeries,
  getServiceError,
  matchForRecords,
  rankHospitalsForRequest,
  readmissionForFeatures,
  scoreNews2ForVitals,
  waitingBandForRequest,
} from '../services/aiService.js';

function handler(fn) {
  return (request, response) => {
    try {
      return response.json(fn(request.body || {}));
    } catch (error) {
      const { status, message } = getServiceError(error);
      return response.status(status).json({ error: message });
    }
  };
}

export const scoreNews2 = handler((body) => scoreNews2ForVitals(body.vitals));
export const rankHospitals = handler((body) => rankHospitalsForRequest(body.hospitals, body.requiredSpecialty));
export const forecast = handler((body) =>
  forecastForSeries(body.series, {
    horizon: body.horizon,
    holdoutDays: body.holdoutDays ?? body.holdout_days,
    surgeMultiplier: body.surgeMultiplier ?? body.surge_multiplier,
  }),
);
export const matchRecords = handler((body) => matchForRecords(body.recordA, body.recordB));
export const evaluatePairs = handler((body) => evaluatePairsForRequest(body.pairs, body.threshold));
export const waitingBand = handler((body) => waitingBandForRequest(body));
export const dischargeLikelihood = handler((body) => dischargeLikelihoodForRequest(body));
export const readmission = handler((body) => readmissionForFeatures(body.features));
