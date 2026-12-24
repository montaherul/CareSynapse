import math
from typing import Any, Dict, List


def seasonal_naive_forecast(series: List[float], horizon: int = 7, season_length: int = 7) -> List[float]:
    if not series:
        return [0.0] * horizon
    preds: List[float] = []
    for step in range(horizon):
        idx = len(series) - season_length + (step % season_length)
        if idx < 0:
            idx = max(0, len(series) - 1)
        preds.append(float(series[idx]))
    return preds


def moving_average_forecast(series: List[float], horizon: int = 7, window: int = 7) -> List[float]:
    if not series:
        return [0.0] * horizon
    w = series[-window:] if len(series) >= window else series
    avg = sum(w) / len(w)
    return [round(avg, 2)] * horizon


def linear_regression_forecast(series: List[float], horizon: int = 7) -> List[float]:
    n = len(series)
    if n == 0:
        return [0.0] * horizon
    if n == 1:
        return [float(series[0])] * horizon

    xs = list(range(n))
    mean_x = sum(xs) / n
    mean_y = sum(series) / n

    num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, series))
    den = sum((x - mean_x) ** 2 for x in xs)
    slope = (num / den) if den else 0.0
    intercept = mean_y - slope * mean_x

    preds: List[float] = []
    for step in range(1, horizon + 1):
        val = intercept + slope * (n - 1 + step)
        preds.append(round(max(0.0, val), 2))
    return preds


def _mae(actual: List[float], predicted: List[float]) -> float:
    if not actual or len(actual) != len(predicted):
        return math.nan
    return round(sum(abs(a - p) for a, p in zip(actual, predicted)) / len(actual), 4)


def evaluate_and_forecast(
    series: List[float],
    horizon: int = 7,
    holdout_days: int = 14,
    surge_multiplier: float = 1.25,
) -> Dict[str, Any]:
    """
    Compares seasonal-naive, 7-day moving average, and linear regression on held-out
    days (default 14), selects the lowest-MAE baseline, and emits a surge alert.
    """
    if len(series) <= holdout_days + 7:
        holdout_days = max(1, len(series) // 4)

    train = series[:-holdout_days]
    actual = series[-holdout_days:]

    models = {
        "seasonal_naive": lambda s, h: seasonal_naive_forecast(s, h, season_length=7),
        "moving_avg_7d": lambda s, h: moving_average_forecast(s, h, window=7),
        "linear_regression": lambda s, h: linear_regression_forecast(s, h),
    }

    mae_scores: Dict[str, float] = {}
    for name, fn in models.items():
        # Rolling 7-day evaluation slices inside holdout window
        preds_all: List[float] = []
        history = list(train)
        for i in range(0, len(actual), 7):
            chunk = actual[i : i + 7]
            preds_all.extend(fn(history, len(chunk)))
            history.extend(chunk)
        mae_scores[name] = _mae(actual, preds_all)

    best_model = min(mae_scores, key=mae_scores.get)
    next_forecast = models[best_model](series, horizon)

    baseline_avg = (sum(series[-14:]) / len(series[-14:])) if series else 0.0
    peak_forecast = max(next_forecast) if next_forecast else 0.0
    surge_threshold = baseline_avg * surge_multiplier
    surge_alert = bool(baseline_avg > 0 and peak_forecast >= surge_threshold)

    return {
        "best_model": best_model,
        "holdout_days": holdout_days,
        "mae_by_model": mae_scores,
        "forecast_horizon_days": horizon,
        "forecast": next_forecast,
        "baseline_14d_avg": round(baseline_avg, 2),
        "surge_threshold": round(surge_threshold, 2),
        "surge_alert": surge_alert,
        "data_label": "simulated_or_public_series_verify_in_disclosure",
    }