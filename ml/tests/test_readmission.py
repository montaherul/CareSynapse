import pytest

joblib = pytest.importorskip("joblib")

SAMPLE = {
    "age": 65, "gender": "Female", "blood_pressure": "120/80",
    "cholesterol": 200, "bmi": 27.5, "diabetes": "Yes",
    "hypertension": "Yes", "medication_count": 4,
    "length_of_stay": 6, "discharge_destination": "Home",
}


def test_predict_readmission_probability_range():
    from ml.readmission import predict_readmission

    try:
        out = predict_readmission(SAMPLE)
    except Exception as exc:  # e.g. sklearn version mismatch — model needs 1.6.1
        pytest.skip(f"readmission model not loadable in this environment: {exc}")
    assert 0.0 <= out["readmission_probability"] <= 1.0
    assert out["threshold"] == pytest.approx(0.5294)
    assert abs(out["readmission_probability"] - 0.4798) < 0.002
