from typing import Any, Dict, List


WEIGHTS = {
    "specialty": 0.25,
    "bed": 0.20,
    "travel": 0.20,
    "queue": 0.15,
    "doctor": 0.10,
    "forecast_load": 0.10,
}


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def rank_hospitals(
    hospitals: List[Dict[str, Any]],
    required_specialty: str = "",
) -> List[Dict[str, Any]]:
    req = required_specialty.strip().lower()
    ranked: List[Dict[str, Any]] = []

    for h in hospitals:
        specialties = [s.strip().lower() for s in h.get("specialties", [])]
        specialty_score = 1.0 if (not req or req in specialties) else 0.0

        available_beds = max(0, int(h.get("available_beds", 0)))
        bed_score = _clamp01(available_beds / 10.0)

        travel_min = max(0.0, float(h.get("travel_minutes", 60.0)))
        travel_score = _clamp01(1.0 - (travel_min / 60.0))

        queue_len = max(0, int(h.get("queue_length", 0)))
        queue_score = _clamp01(1.0 - (queue_len / 20.0))

        doctor_available = 1.0 if h.get("doctor_available", False) else 0.0

        forecast_load_pct = float(h.get("forecast_load_pct", 50.0))
        forecast_score = _clamp01(1.0 - (forecast_load_pct / 100.0))

        breakdown = {
            "specialty": round(specialty_score * WEIGHTS["specialty"], 4),
            "bed": round(bed_score * WEIGHTS["bed"], 4),
            "travel": round(travel_score * WEIGHTS["travel"], 4),
            "queue": round(queue_score * WEIGHTS["queue"], 4),
            "doctor": round(doctor_available * WEIGHTS["doctor"], 4),
            "forecast_load": round(forecast_score * WEIGHTS["forecast_load"], 4),
        }
        total_score = round(sum(breakdown.values()) * 100, 2)

        ranked.append({
            "hospital_id": h.get("id"),
            "name": h.get("name"),
            "total_score": total_score,
            "breakdown": breakdown,
            "available_beds": available_beds,
            "travel_minutes": travel_min,
            "doctor_available": bool(doctor_available),
        })

    ranked.sort(key=lambda x: (-x["total_score"], x["travel_minutes"]))
    return ranked
