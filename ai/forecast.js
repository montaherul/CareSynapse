// Pure demand forecast baselines + 14-day holdout MAE evaluation (ported from ml/forecast.py).

const round2 = (v) => Math.round(v * 100) / 100;
const round4 = (v) => Math.round(v * 10000) / 10000;

export function seasonalNaiveForecast(series, horizon = 7, seasonLength = 7) {
  if (!series.length) return Array(horizon).fill(0);
  const preds = [];
  for (let step = 0; step < horizon; step++) {
    let idx = series.length - seasonLength + (step % seasonLength);
    if (idx < 0) idx = Math.max(0, series.length - 1);
    preds.push(Number(series[idx]));
  }
  return preds;
}

export function movingAverageForecast(series, horizon = 7, window = 7) {
  if (!series.length) return Array(horizon).fill(0);
  const w = series.length >= window ? series.slice(-window) : series;
  const avg = w.reduce((a, b) => a + b, 0) / w.length;
  return Array(horizon).fill(round2(avg));
}

export function linearRegressionForecast(series, horizon = 7) {
  const n = series.length;
  if (n === 0) return Array(horizon).fill(0);
  if (n === 1) return Array(horizon).fill(Number(series[0]));
  const meanX = (n - 1) / 2;
  const meanY = series.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  series.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  const slope = den ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const preds = [];
  for (let step = 1; step <= horizon; step++) {
    preds.push(round2(Math.max(0, intercept + slope * (n - 1 + step))));
  }
  return preds;
}

function mae(actual, predicted) {
  if (!actual.length || actual.length !== predicted.length) return NaN;
  return round4(actual.reduce((sum, a, i) => sum + Math.abs(a - predicted[i]), 0) / actual.length);
}

export function evaluateAndForecast(series = [], options = {}) {
  const horizon = options.horizon ?? 7;
  let holdoutDays = options.holdoutDays ?? 14;
  const surgeMultiplier = options.surgeMultiplier ?? 1.25;

  if (series.length <= holdoutDays + 7) holdoutDays = Math.max(1, Math.floor(series.length / 4));

  const train = series.slice(0, series.length - holdoutDays);
  const actual = series.slice(-holdoutDays);

  const models = {
    seasonal_naive: (s, h) => seasonalNaiveForecast(s, h, 7),
    moving_avg_7d: (s, h) => movingAverageForecast(s, h, 7),
    linear_regression: (s, h) => linearRegressionForecast(s, h),
  };

  const maeByModel = {};
  for (const [name, fn] of Object.entries(models)) {
    const predsAll = [];
    let history = [...train];
    for (let i = 0; i < actual.length; i += 7) {
      const chunk = actual.slice(i, i + 7);
      predsAll.push(...fn(history, chunk.length));
      history.push(...chunk);
    }
    maeByModel[name] = mae(actual, predsAll);
  }

  const bestModel = Object.entries(maeByModel).reduce((best, [name, value]) =>
    value < maeByModel[best] ? name : best,
  Object.keys(maeByModel)[0]);

  const forecast = models[bestModel](series, horizon);
  const last14 = series.slice(-14);
  const baselineAvg = last14.length ? last14.reduce((a, b) => a + b, 0) / last14.length : 0;
  const peakForecast = forecast.length ? Math.max(...forecast) : 0;
  const surgeThreshold = baselineAvg * surgeMultiplier;
  const surgeAlert = Boolean(baselineAvg > 0 && peakForecast >= surgeThreshold);

  return {
    best_model: bestModel,
    holdout_days: holdoutDays,
    mae_by_model: maeByModel,
    forecast_horizon_days: horizon,
    forecast,
    baseline_14d_avg: round2(baselineAvg),
    surge_threshold: round2(surgeThreshold),
    surge_alert: surgeAlert,
    data_label: 'simulated_or_public_series_verify_in_disclosure',
  };
}
