from typing import Any, Dict, List


def waiting_time_band(
    queue_length: int,
    available_beds: int,
    active_doctors: int,
    news2_tier: str = "LOW",
) -> Dict[str, Any]:
    """
    Advisory waiting-time band (minutes) from queue, beds, staff, and NEWS2 tier.
    Simulated heuristic — not a clinical SLA or diagnosis.
    """
    q = max(0, int(queue_length))
    beds = max(0, int(available_beds))
    docs = max(1, int(active_doctors))
    tier = (news2_tier or "LOW").strip().upper()

    base = (q * 12.0) / docs
    if beds == 0:
        base += 20.0
    elif beds <= 2:
        base += 8.0

    tier_factor = {
        "HIGH": 0.25,
        "MEDIUM": 0.75,
        "LOW_MEDIUM": 0.85,
        "INCOMPLETE_DATA": 1.0,
        "LOW": 1.15,
    }.get(tier, 1.0)

    median_min = round(max(5.0, base * tier_factor), 1)
    low_min = round(max(1.0, median_min * 0.7), 1)
    high_min = round(median_min * 1.45, 1)

    return {
        "low_minutes": low_min,
        "median_minutes": median_min,
        "high_minutes": high_min,
        "news2_tier": tier,
        "label": "simulated_advisory_band",
    }


def discharge_likelihood_score(
    news2_total_score: int,
    missing_vitals_count: int,
    prior_admissions_6m: int = 0,
    length_of_stay_days: float = 2.0,
) -> Dict[str, Any]:
    """
    Advisory discharge-readiness/likelihood score in [0.0, 1.0].
    Simulated baseline — requires clinician sign-off.
    """
    score = 0.82
    reasons: List[str] = []

    if news2_total_score >= 7:
        score -= 0.55
        reasons.append("High NEWS2 score")
    elif news2_total_score >= 5:
        score -= 0.30
        reasons.append("Medium NEWS2 score")
    elif news2_total_score >= 3:
        score -= 0.12
        reasons.append("Elevated NEWS2 parameter")

    if missing_vitals_count > 0:
        score -= min(0.35, 0.12 * missing_vitals_count)
        reasons.append(f"{missing_vitals_count} missing vital(s)")

    if prior_admissions_6m >= 2:
        score -= 0.10
        reasons.append("Frequent recent readmissions")

    if length_of_stay_days >= 5.0:
        score -= 0.05
        reasons.append("Extended stay")

    clamped = round(max(0.0, min(1.0, score)), 3)
    return {
        "discharge_likelihood": clamped,
        "confidence": "LOW" if missing_vitals_count > 0 else "MEDIUM",
        "reasons": reasons or ["Stable baseline inputs"],
        "label": "simulated_advisory_score",
    }
