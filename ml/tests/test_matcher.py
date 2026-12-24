from ml.matcher import evaluate_pairs, match_records


def test_likely_duplicate():
    a = {"nid": "1990123456", "phone": "+8801711-223344", "full_name": "Rahima Begum", "dob": "1990-05-12"}
    b = {"nid": "1990123456", "phone": "01711223344", "full_name": "Begum Rahima", "dob": "1990-05-12"}
    res = match_records(a, b)
    assert res["decision"] == "LIKELY_DUPLICATE"
    assert res["match_score"] >= 0.80


def test_review_conflict():
    a = {"nid": "1990123456", "phone": "01711223344", "full_name": "Rahima Begum", "dob": "1990-05-12"}
    b = {"nid": "1990123456", "phone": "01900000000", "full_name": "Rahima Akter", "dob": "1991-01-01"}
    res = match_records(a, b)
    assert res["decision"] == "REVIEW_CONFLICT"
    assert "DOB conflict" in res["reasons"]


def test_distinct_records():
    a = {"nid": "1111111111", "phone": "01711000001", "full_name": "Karim Uddin", "dob": "1985-03-10"}
    b = {"nid": "2222222222", "phone": "01822000002", "full_name": "Salma Khatun", "dob": "1998-11-22"}
    res = match_records(a, b)
    assert res["decision"] == "DISTINCT"
    assert res["match_score"] < 0.50


def test_evaluate_pairs():
    pairs = [
        (
            {"nid": "1001", "phone": "01711111111", "full_name": "Amina Begum", "dob": "1992-01-01"},
            {"nid": "1001", "phone": "01711111111", "full_name": "Amina Begum", "dob": "1992-01-01"},
            1,
        ),
        (
            {"nid": "1002", "phone": "01722222222", "full_name": "Tariq Hasan", "dob": "1988-02-02"},
            {"nid": "1003", "phone": "01833333333", "full_name": "Nadia Islam", "dob": "1995-07-07"},
            0,
        ),
    ]
    metrics = evaluate_pairs(pairs, threshold=0.70)
    assert metrics["precision"] == 1.0
    assert metrics["recall"] == 1.0
    assert metrics["f1"] == 1.0