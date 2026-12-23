from typing import Dict, Any, List, Optional


def score_news2(vitals: Dict[str, Optional[float]]) -> Dict[str, Any]:
    """
    Pure rule-based NEWS2 (National Early Warning Score 2) calculator.
    Clinical rule only — NOT a medical diagnosis.
    """
    reasons: List[str] = []
    missing_vitals: List[str] = []
    scores: Dict[str, int] = {}

    rr = vitals.get("respiration_rate")
    spo2 = vitals.get("spo2")
    on_o2 = bool(vitals.get("supplemental_o2", False))
    sbp = vitals.get("systolic_bp")
    hr = vitals.get("heart_rate")
    temp = vitals.get("temperature_c")
    acvpu = (vitals.get("consciousness") or "").strip().upper()  # "A" or "CVPU"

    # Respiration rate (breaths/min)
    if rr is None:
        missing_vitals.append("respiration_rate")
    elif rr <= 8:
        scores["respiration_rate"] = 3
        reasons.append(f"Critical low respiration rate ({rr}/min)")
    elif rr <= 11:
        scores["respiration_rate"] = 1
    elif rr <= 20:
        scores["respiration_rate"] = 0
    elif rr <= 24:
        scores["respiration_rate"] = 2
        reasons.append(f"Elevated respiration rate ({rr}/min)")
    else:
        scores["respiration_rate"] = 3
        reasons.append(f"Critical high respiration rate ({rr}/min)")

    # SpO2 Scale 1 (%)
    if spo2 is None:
        missing_vitals.append("spo2")
    elif spo2 <= 91:
        scores["spo2"] = 3
        reasons.append(f"Critical low SpO2 ({spo2}%)")
    elif spo2 <= 93:
        scores["spo2"] = 2
        reasons.append(f"Low SpO2 ({spo2}%)")
    elif spo2 <= 95:
        scores["spo2"] = 1
    else:
        scores["spo2"] = 0

    # Supplemental oxygen
    if on_o2:
        scores["supplemental_o2"] = 2
        reasons.append("Patient on supplemental oxygen")
    else:
        scores["supplemental_o2"] = 0

    # Systolic Blood Pressure (mmHg)
    if sbp is None:
        missing_vitals.append("systolic_bp")
    elif sbp <= 90:
        scores["systolic_bp"] = 3
        reasons.append(f"Critical low systolic BP ({sbp} mmHg)")
    elif sbp <= 100:
        scores["systolic_bp"] = 2
        reasons.append(f"Low systolic BP ({sbp} mmHg)")
    elif sbp <= 110:
        scores["systolic_bp"] = 1
    elif sbp <= 219:
        scores["systolic_bp"] = 0
    else:
        scores["systolic_bp"] = 3
        reasons.append(f"Critical high systolic BP ({sbp} mmHg)")

    # Heart Rate (bpm)
    if hr is None:
        missing_vitals.append("heart_rate")
    elif hr <= 40:
        scores["heart_rate"] = 3
        reasons.append(f"Critical low heart rate ({hr} bpm)")
    elif hr <= 50:
        scores["heart_rate"] = 1
    elif hr <= 90:
        scores["heart_rate"] = 0
    elif hr <= 110:
        scores["heart_rate"] = 1
    elif hr <= 130:
        scores["heart_rate"] = 2
        reasons.append(f"Elevated heart rate ({hr} bpm)")
    else:
        scores["heart_rate"] = 3
        reasons.append(f"Critical high heart rate ({hr} bpm)")

    # Consciousness (ACVPU)
    if not acvpu:
        missing_vitals.append("consciousness")
    elif acvpu == "A":
        scores["consciousness"] = 0
    else:
        scores["consciousness"] = 3
        reasons.append(f"Altered consciousness ({acvpu})")

    # Temperature (°C)
    if temp is None:
        missing_vitals.append("temperature_c")
    elif temp <= 35.0:
        scores["temperature_c"] = 3
        reasons.append(f"Hypothermia ({temp}°C)")
    elif temp <= 36.0:
        scores["temperature_c"] = 1
    elif temp <= 38.0:
        scores["temperature_c"] = 0
    elif temp <= 39.0:
        scores["temperature_c"] = 1
    else:
        scores["temperature_c"] = 2
        reasons.append(f"High fever ({temp}°C)")

    total_score = sum(scores.values())
    has_single_3 = any(v == 3 for v in scores.values())

    if missing_vitals:
        risk_tier = "INCOMPLETE_DATA"
        reasons.append(f"Missing vitals: {', '.join(missing_vitals)}")
    elif total_score >= 7:
        risk_tier = "HIGH"
    elif total_score >= 5:
        risk_tier = "MEDIUM"
    elif has_single_3:
        risk_tier = "LOW_MEDIUM"
        reasons.append("Single parameter scored 3 — urgent clinical review recommended")
    else:
        risk_tier = "LOW"

    return {
        "total_score": total_score,
        "risk_tier": risk_tier,
        "single_parameter_3": has_single_3,
        "component_scores": scores,
        "missing_vitals": missing_vitals,
        "reasons": reasons,
        "disclaimer": "Clinical rule (NEWS2) for triage support only; not a diagnosis.",
    }