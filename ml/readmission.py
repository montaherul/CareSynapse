"""Offline Python inference for the readmission Pipeline.

Requires the pinned environment in ml/requirements.txt
(scikit-learn==1.6.1; newer sklearn cannot unpickle this model).
The live Express service uses ai/readmission.js (exported trees) instead.
"""
import json
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd

ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
FEATURE_COLUMNS = [
    "age", "gender", "blood_pressure", "cholesterol", "bmi",
    "diabetes", "hypertension", "medication_count",
    "length_of_stay", "discharge_destination",
]


@lru_cache(maxsize=1)
def _load_model():
    return joblib.load(ARTIFACTS / "readmission_model.joblib")


def predict_readmission(features):
    metrics = json.loads((ARTIFACTS / "train_metrics.json").read_text(encoding="utf-8"))
    threshold = float(metrics.get("best_threshold", 0.5294))
    row = {col: features.get(col) for col in FEATURE_COLUMNS}
    frame = pd.DataFrame([row], columns=FEATURE_COLUMNS)
    probability = float(_load_model().predict_proba(frame)[0][1])
    return {
        "readmission_probability": round(probability, 4),
        "predicted_readmitted": probability >= threshold,
        "threshold": threshold,
        "label": "simulated_offline_model",
        "disclaimer": "Offline Kaggle-trained demo model (AUC 0.5632); advisory only, not a clinical decision.",
    }
