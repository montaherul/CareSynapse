"""Export the sklearn readmission Pipeline to JSON for JS inference.

Run with the pinned environment (see ml/requirements.txt):
    python ml/export_readmission_js.py
Writes ai/readmissionModel.json used by ai/readmission.js on Render.
"""
import json
from pathlib import Path

import joblib

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "ml" / "artifacts" / "readmission_model.joblib"
METRICS_PATH = ROOT / "ml" / "artifacts" / "train_metrics.json"
OUT_PATH = ROOT / "ai" / "readmissionModel.json"


def r6(values):
    return [round(float(v), 6) for v in values]


def main():
    model = joblib.load(MODEL_PATH)
    prep = model.steps[0][1]
    forest = model.steps[-1][1]
    transformers = {name: (trans, cols) for name, trans, cols in prep.transformers_}

    num_trans, num_cols = transformers["num"]
    cat_trans, cat_cols = transformers["cat"]
    num_pipe = num_trans.named_steps
    cat_pipe = cat_trans.named_steps

    trees = []
    for est in forest.estimators_:
        tree = est.tree_
        values = tree.value[:, 0, :]
        totals = values.sum(axis=1)
        proba1 = [round(float(v[1] / t), 6) if t else 0.0 for v, t in zip(values, totals)]
        trees.append(
            {
                "left": [int(v) for v in tree.children_left],
                "right": [int(v) for v in tree.children_right],
                "feature": [int(v) for v in tree.feature],
                "threshold": r6(tree.threshold),
                "proba1": proba1,
            }
        )

    metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    payload = {
        "source": "ml/artifacts/readmission_model.joblib (sklearn Pipeline, trained with scikit-learn 1.6.1)",
        "threshold": metrics.get("best_threshold", 0.5294),
        "numeric": {
            "features": [str(c) for c in num_cols],
            "impute": r6(num_pipe["imp"].statistics_),
            "mean": r6(num_pipe["sc"].mean_),
            "scale": r6(num_pipe["sc"].scale_),
        },
        "categorical": {
            "features": [str(c) for c in cat_cols],
            "impute": [str(v) for v in cat_pipe["imp"].statistics_],
            "categories": [[str(c) for c in cats] for cats in cat_pipe["ohe"].categories_],
        },
        "trees": trees,
    }
    OUT_PATH.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    total_nodes = sum(len(t["left"]) for t in trees)
    print(f"wrote {OUT_PATH} trees={len(trees)} nodes={total_nodes} bytes={OUT_PATH.stat().st_size}")


if __name__ == "__main__":
    main()
