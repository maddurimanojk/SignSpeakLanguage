from fastapi.testclient import TestClient
from app.main import app
from app.services.isl154_matcher import SIGNS_154, match_isl154_from_landmarks

client = TestClient(app)


def _make_hand(up_fingers):
    """Build realistic 21 (x,y) hand landmarks where only up_fingers are extended."""
    pts = [(0.5, 0.78)] * 21
    # MCP knuckles (5, 9, 13, 17)
    pts[5], pts[9], pts[13], pts[17] = (0.42, 0.56), (0.48, 0.54), (0.54, 0.55), (0.60, 0.58)
    # Thumb (1..4)
    if "thumb" in up_fingers:
        pts[1], pts[2], pts[3], pts[4] = (0.44, 0.72), (0.37, 0.65), (0.32, 0.56), (0.28, 0.48)
    else:
        pts[1], pts[2], pts[3], pts[4] = (0.46, 0.72), (0.45, 0.66), (0.48, 0.62), (0.52, 0.60)

    def finger(key, mcp_x, tip_y_up, pip_y):
        if key in up_fingers:
            return [(mcp_x, pip_y), (mcp_x, (pip_y + tip_y_up) / 2), (mcp_x, tip_y_up)]
        return [(mcp_x, pip_y), (mcp_x, pip_y + 0.04), (mcp_x, pip_y + 0.09)]

    pts[6], pts[7], pts[8] = finger("index", 0.42, 0.25, 0.43)
    pts[10], pts[11], pts[12] = finger("middle", 0.48, 0.21, 0.41)
    pts[14], pts[15], pts[16] = finger("ring", 0.54, 0.24, 0.42)
    pts[18], pts[19], pts[20] = finger("pinky", 0.60, 0.30, 0.46)
    return pts


def test_154_curriculum_loaded():
    assert len(SIGNS_154) == 154


def test_distinct_hand_postures_recognize_different_signs():
    one_hand = _make_hand({"index"})
    two_hand = _make_hand({"index", "middle"})
    five_hand = _make_hand({"thumb", "index", "middle", "ring", "pinky"})
    thumbs_up = _make_hand({"thumb"})
    shaka_water = _make_hand({"thumb", "pinky"})

    r1 = match_isl154_from_landmarks([one_hand])
    r2 = match_isl154_from_landmarks([two_hand])
    r5 = match_isl154_from_landmarks([five_hand])
    ry = match_isl154_from_landmarks([thumbs_up])
    rw = match_isl154_from_landmarks([shaka_water])
    r_two_hands = match_isl154_from_landmarks([five_hand, five_hand])

    recognized = {r1["sign"], r2["sign"], r5["sign"], ry["sign"], rw["sign"], r_two_hands["sign"]}
    assert len(recognized) >= 5
    assert r1["is_valid"] and r1["hand_detected"]
    assert len(r1["candidates"]) >= 3


def test_api_predict_isl154_categories():
    sample_open = _make_hand({"thumb", "index", "middle", "ring", "pinky"})
    for cat in ["All", "People", "Food", "Places", "Emergency", "Phrases"]:
        resp = client.post("/predict/isl154", json={"landmarks": sample_open, "category": cat})
        assert resp.status_code == 200
        body = resp.json()
        assert body["is_valid"] is True
        assert body["inference_mode"] == "MEDIAPIPE_ISL_154"
        assert not body["sign"].startswith("Number ")
        if cat != "All":
            assert body["category"] == cat


def test_api_predict_isl154_empty_landmarks():
    resp = client.post("/predict/isl154", json={"landmarks": []})
    assert resp.status_code == 200
    body = resp.json()
    assert body["sign"] == "NO_HAND_DETECTED"
    assert body["is_valid"] is False
