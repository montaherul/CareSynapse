import json
from pathlib import Path

from ml.forecast import evaluate_and_forecast
from ml.matcher import evaluate_pairs, match_records
from ml.news2 import score_news2
import ml.ranking as _ranking

rank_hospitals = getattr(
    _ranking,
    "rank_hospitals",
    getattr(_ranking, "rank_facilities", getattr(_ranking, "score_hospitals", None)),
)
if rank_hospitals is None:
    raise ImportError("No ranking function found in ml.ranking")
from ml.stretch import discharge_likelihood_score, waiting_time_band


def main() -> None:
    news2_out = score_news2({
        "respiration_rate": 22,
        "spo2": 93,
        "supplemental_o2": False,
        "systolic_bp": 105,
        "heart_rate": 85,
        "consciousness": "A",
        "temperature_c": 37.2,
    })

    pairs = [
        (
            {"nid": "1001", "phone": "01711111111", "full_name": "Rahima Begum", "dob": "1990-05-12"},
            {"nid": "1001", "phone": "+8801711111111", "full_name": "Begum Rahima", "dob": "1990-05-12"},
            1,
        ),
        (
            {"nid": "1002", "phone": "01722222222", "full_name": "Karim Uddin", "dob": "1985-03-10"},
            {"nid": "1003", "phone": "01833333333", "full_name": "Salma Khatun", "dob": "1998-11-22"},
            0,
        ),
    ]
    matcher_metrics = evaluate_pairs(pairs, threshold=0.70)
    sample_match = match_records(pairs[0][0], pairs[0][1])

    ranking_out = rank_hospitals(
        [
            {
                "id": "H1",
                "name": "Dhaka Central General",
                "specialties": ["cardiology", "medicine"],
                "available_beds": 6,
                "travel_minutes": 18,
                "queue_length": 7,
                "doctor_available": True,
                "forecast_load_pct": 65,
            },
            {
                "id": "H2",
                "name": "Metro Care Clinic",
                "specialties": ["medicine"],
                "available_beds": 2,
                "travel_minutes": 12,
                "queue_length": 14,
                "doctor_available": False,
                "forecast_load_pct": 85,
            },
        ],
        required_specialty="cardiology",
    )

    series = [float(40 + (i % 7) * 2 + (18 if i >= 28 else 0)) for i in range(35)]
    forecast_out = evaluate_and_forecast(series, horizon=7, holdout_days=14)

    stretch_out = {
        "waiting_time_band": waiting_time_band(7, 6, 3, news2_out["risk_tier"]),
        "discharge_likelihood": discharge_likelihood_score(
            news2_out["total_score"],
            len(news2_out["missing_vitals"]),
        ),
    }

    artifacts_dir = Path("ml/artifacts")
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "disclosure": "Simulated/synthetic evaluation for hackathon demo; NEWS2 is a clinical rule, not a diagnosis.",
        "matcher_metrics": matcher_metrics,
        "forecast_mae_by_model": forecast_out["mae_by_model"],
        "forecast_best_model": forecast_out["best_model"],
        "surge_alert": forecast_out["surge_alert"],
    }
    (artifacts_dir / "metrics.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print(json.dumps({
        "news2": news2_out,
        "sample_match": sample_match,
        "top_hospital": ranking_out[0] if ranking_out else None,
        "forecast": forecast_out,
        "stretch": stretch_out,
    }, indent=2))


if __name__ == "__main__":
    main()
