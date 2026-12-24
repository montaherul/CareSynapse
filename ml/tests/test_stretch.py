from ml.stretch import discharge_likelihood_score, waiting_time_band


def test_waiting_time_band_high_priority_shorter_than_low():
    high = waiting_time_band(queue_length=10, available_beds=2, active_doctors=2, news2_tier="HIGH")
    low = waiting_time_band(queue_length=10, available_beds=2, active_doctors=2, news2_tier="LOW")
    assert high["median_minutes"] < low["median_minutes"]
    assert high["low_minutes"] <= high["median_minutes"] <= high["high_minutes"]


def test_discharge_likelihood_penalizes_missing_vitals():
    complete = discharge_likelihood_score(news2_total_score=1, missing_vitals_count=0)
    incomplete = discharge_likelihood_score(news2_total_score=1, missing_vitals_count=2)
    assert incomplete["discharge_likelihood"] < complete["discharge_likelihood"]
    assert incomplete["confidence"] == "LOW"