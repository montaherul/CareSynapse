import re
from typing import Any, Dict, List, Optional, Tuple


def _norm_text(value: Optional[str]) -> str:
    if not value:
        return ""
    cleaned = re.sub(r"[^a-z0-9\s]", " ", value.lower())
    return " ".join(cleaned.split())


def _norm_phone(value: Optional[str]) -> str:
    if not value:
        return ""
    digits = re.sub(r"\D", "", value)
    if digits.startswith("880") and len(digits) == 13:
        digits = digits[3:]
    elif digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    return digits


def _token_jaccard(a: str, b: str) -> float:
    ta, tb = set(a.split()), set(b.split())
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


def match_records(rec_a: Dict[str, Any], rec_b: Dict[str, Any]) -> Dict[str, Any]:
    """
    Pure duplicate-record scorer returning score in [0.0, 1.0] and human-readable reasons.
    """
    reasons: List[str] = []
    weighted_sum = 0.0
    total_weight = 0.0

    # 1. National / facility ID exact match (strongest signal)
    id_a = _norm_text(rec_a.get("nid") or rec_a.get("national_id"))
    id_b = _norm_text(rec_b.get("nid") or rec_b.get("national_id"))
    if id_a and id_b:
        total_weight += 0.35
        if id_a == id_b:
            weighted_sum += 0.35
            reasons.append("Exact ID match")
        else:
            reasons.append("ID mismatch")

    # 2. Phone match
    ph_a = _norm_phone(rec_a.get("phone"))
    ph_b = _norm_phone(rec_b.get("phone"))
    if ph_a and ph_b:
        total_weight += 0.25
        if ph_a == ph_b:
            weighted_sum += 0.25
            reasons.append("Normalized phone match")

    # 3. Name similarity
    name_a = _norm_text(rec_a.get("full_name") or rec_a.get("name"))
    name_b = _norm_text(rec_b.get("full_name") or rec_b.get("name"))
    if name_a and name_b:
        total_weight += 0.25
        sim = _token_jaccard(name_a, name_b)
        weighted_sum += 0.25 * sim
        if sim >= 0.5:
            reasons.append(f"Name token similarity ({sim:.2f})")

    # 4. Date of birth
    dob_a = (rec_a.get("dob") or "").strip()
    dob_b = (rec_b.get("dob") or "").strip()
    if dob_a and dob_b:
        total_weight += 0.15
        if dob_a == dob_b:
            weighted_sum += 0.15
            reasons.append("DOB exact match")
        else:
            reasons.append("DOB conflict")

    score = round(weighted_sum / total_weight, 4) if total_weight > 0 else 0.0

    if score >= 0.80:
        decision = "LIKELY_DUPLICATE"
    elif score >= 0.50:
        decision = "REVIEW_CONFLICT"
    else:
        decision = "DISTINCT"

    return {
        "match_score": score,
        "decision": decision,
        "reasons": reasons,
    }


def evaluate_pairs(
    pairs: List[Tuple[Dict[str, Any], Dict[str, Any], int]],
    threshold: float = 0.70,
) -> Dict[str, float]:
    """
    Compute precision, recall, and F1 on labeled simulated pairs: (rec_a, rec_b, is_duplicate).
    """
    tp = fp = fn = 0
    for a, b, label in pairs:
        pred = 1 if match_records(a, b)["match_score"] >= threshold else 0
        if pred == 1 and label == 1:
            tp += 1
        elif pred == 1 and label == 0:
            fp += 1
        elif pred == 0 and label == 1:
            fn += 1

    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0

    return {
        "threshold": threshold,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "tp": tp,
        "fp": fp,
        "fn": fn,
    }

    has_id_match = "Exact ID match" in reasons
    has_conflict = ("DOB conflict" in reasons) or ("ID mismatch" in reasons)

    if score >= 0.80 and not has_conflict:
        decision = "LIKELY_DUPLICATE"
    elif score >= 0.50 or (has_id_match and has_conflict):
        decision = "REVIEW_CONFLICT"
    else:
        decision = "DISTINCT"