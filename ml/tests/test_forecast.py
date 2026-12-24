from ml.forecast import (
    evaluate_and_forecast,
    linear_regression_forecast,
    moving_average_forecast,
    seasonal_naive_forecast,
)


def test_seasonal_naive_repeats_last_season():
    assert seasonal_naive_forecast([1, 2, 3, 4, 5, 6, 7, 8], horizon=3, season_length=7) == [2.0, 3.0, 4.0]


def test_moving_average_is_flat():
    assert moving_average_forecast([10, 20, 30], horizon=2, window=3) == [20.0, 20.0]


def test_linear_regression_extrapolates_upward_trend():
    out = linear_regression_forecast([10, 20, 30, 40], horizon=2)
    assert out[0] > 40


def test_evaluate_selects_best_model_and_surges():
    series = [float(40 + (i % 7) * 2 + (18 if i >= 28 else 0)) for i in range(35)]
    out = evaluate_and_forecast(series, horizon=7, holdout_days=14)
    assert out["best_model"] == "seasonal_naive"
    assert out["mae_by_model"]["seasonal_naive"] == 9.0
    assert out["surge_alert"] is True
    assert len(out["forecast"]) == 7
