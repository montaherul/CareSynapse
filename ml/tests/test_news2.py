from ml.news2 import score_news2


def test_low_risk():
    res = score_news2({
        "respiration_rate": 16, "spo2": 98, "supplemental_o2": False,
        "systolic_bp": 120, "heart_rate": 72, "consciousness": "A", "temperature_c": 36.8
    })
    assert res["total_score"] == 0
    assert res["risk_tier"] == "LOW"


def test_single_parameter_3():
    res = score_news2({
        "respiration_rate": 16, "spo2": 98, "supplemental_o2": False,
        "systolic_bp": 120, "heart_rate": 72, "consciousness": "C", "temperature_c": 36.8
    })
    assert res["total_score"] == 3
    assert res["single_parameter_3"] is True
    assert res["risk_tier"] == "LOW_MEDIUM"


def test_medium_risk():
    res = score_news2({
        "respiration_rate": 22, "spo2": 93, "supplemental_o2": False,
        "systolic_bp": 105, "heart_rate": 85, "consciousness": "A", "temperature_c": 37.2
    })
    assert res["total_score"] == 5
    assert res["risk_tier"] == "MEDIUM"


def test_high_risk():
    res = score_news2({
        "respiration_rate": 28, "spo2": 90, "supplemental_o2": True,
        "systolic_bp": 88, "heart_rate": 135, "consciousness": "V", "temperature_c": 39.5
    })
    assert res["total_score"] >= 7
    assert res["risk_tier"] == "HIGH"


def test_missing_vital():
    res = score_news2({
        "respiration_rate": 16, "spo2": None, "supplemental_o2": False,
        "systolic_bp": 120, "heart_rate": 72, "consciousness": "A", "temperature_c": 36.8
    })
    assert "spo2" in res["missing_vitals"]
    assert res["risk_tier"] == "INCOMPLETE_DATA"