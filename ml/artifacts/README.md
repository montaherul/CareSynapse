# Readmission model artifact

- `readmission_model.joblib` — sklearn Pipeline (preprocessor + RandomForest, 300 trees),
  trained with **scikit-learn 1.6.1**. Newer sklearn versions fail to unpickle it;
  use the pinned environment in `ml/requirements.txt` (Python 3.9–3.13).
- Trained offline on the Kaggle `hospital_readmissions_30k.csv` dataset
  (30,000 rows, 24,000 train / 6,000 test; dataset not vendored in this repo).
  See `train_metrics.json` for features, threshold **0.5294**, ROC-AUC **0.5632**, F1 **0.2413**.
- Honest limitation: this is a weak model. It is evaluation/presentation evidence,
  not a clinical decision tool.
- Live serving: `ml/export_readmission_js.py` exports the trained trees/preprocessing
  to `ai/readmissionModel.json`; `ai/readmission.js` reproduces `predict_proba`
  in Node so the Express service on Render can serve it without Python.
- Python-side inference: `ml/readmission.py::predict_readmission`.
