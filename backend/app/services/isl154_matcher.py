import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


_DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "isl_signs_154.json"


def _load_signs() -> List[Dict[str, Any]]:
    if _DATA_PATH.exists():
        return json.loads(_DATA_PATH.read_text(encoding="utf-8"))
    return []


SIGNS_154: List[Dict[str, Any]] = _load_signs()


def _dist(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _derive_expected_pose(sign: Dict[str, Any]) -> Dict[str, Any]:
    name = (sign.get("name") or "").lower()
    hint = f"{sign.get('gestureHint', '')} {sign.get('description', '')}".lower()

    two_hands = any(
        kw in hint
        for kw in (
            "both palm",
            "both hand",
            "both fist",
            "clap",
            "palm onto",
            "other palm",
            "together",
            "namaste",
            "hands face",
            "roof",
        )
    )

    motion = "steady"
    if "circle" in hint or "rub" in hint:
        motion = "circle"
    elif "wave" in hint or "shake" in hint or "wiggle" in hint:
        motion = "wave"
    elif "tap" in hint or "touch" in hint:
        motion = "tap"
    elif "raise" in hint or "upward" in hint or " up" in hint:
        motion = "up"
    elif "lower" in hint or "downward" in hint or " down" in hint:
        motion = "down"

    orientation = "up"
    if "point down" in hint or "downward" in hint or "palm down" in hint:
        orientation = "down"
    elif "sideways" in hint or "point left" in hint or "point right" in hint or "across" in hint:
        orientation = "side"

    # Canonical 5-finger signatures: [thumb, index, middle, ring, pinky] in {'up','bent','down','pinch'}
    if name in ("0", "zero") or "zero" in name or "round o" in hint:
        fingers = ("pinch", "pinch", "down", "down", "down")
        shape = "o_pinch"
    elif name in ("1", "one") or ("one" in name and sign.get("category") == "Basic"):
        fingers = ("down", "up", "down", "down", "down")
        shape = "one_index"
    elif name in ("2", "two") or ("two" in name and sign.get("category") == "Basic"):
        fingers = ("down", "up", "up", "down", "down")
        shape = "two_v"
    elif name in ("3", "three") or ("three" in name and sign.get("category") == "Basic"):
        fingers = ("up", "up", "up", "down", "down")
        shape = "three"
    elif name in ("4", "four") or ("four" in name and sign.get("category") == "Basic"):
        fingers = ("down", "up", "up", "up", "up")
        shape = "four"
    elif name in ("5", "five") or ("five" in name and sign.get("category") == "Basic"):
        fingers = ("up", "up", "up", "up", "up")
        shape = "open_palm"
    elif "thumb" in hint and "up" in hint:
        fingers = ("up", "down", "down", "down", "down")
        shape = "thumbs_up"
    elif "thumb" in hint and "down" in hint:
        fingers = ("up", "down", "down", "down", "down")
        orientation = "down"
        shape = "thumbs_down"
    elif "pinky" in hint or "phone" in name or "call" in name or "water" in name or "drink" in name:
        fingers = ("up", "down", "down", "down", "up")
        shape = "shaka_phone"
    elif "fist" in hint or "closed hand" in hint:
        fingers = ("down", "down", "down", "down", "down")
        shape = "fist"
    elif "pinch" in hint or "eat" in hint or "food" in name or "rice" in name or "salt" in name:
        fingers = ("pinch", "pinch", "pinch", "down", "down")
        shape = "pinch"
    elif "two finger" in hint or "peace" in hint or "walk" in hint or "look" in hint or "see" in name:
        fingers = ("down", "up", "up", "down", "down")
        shape = "two_v"
    elif "index" in hint or "point" in hint:
        fingers = ("down", "up", "down", "down", "down")
        shape = "one_index"
    elif "cup" in hint or "claw" in hint or "c-shape" in hint:
        fingers = ("up", "bent", "bent", "bent", "bent")
        shape = "cupped"
    else:
        fingers = ("up", "up", "up", "up", "up")
        shape = "open_palm"

    return {
        "fingers": fingers,
        "shape": shape,
        "two_hands": two_hands,
        "motion": motion,
        "orientation": orientation,
    }


_SIGN_PROFILES: List[Tuple[Dict[str, Any], Dict[str, Any]]] = [
    (s, _derive_expected_pose(s)) for s in SIGNS_154
]


def extract_hand_descriptor(
    hands_landmarks: List[List[Tuple[float, float]]],
    prev_landmarks: Optional[List[Tuple[float, float]]] = None,
) -> Dict[str, Any]:
    """Compute geometric 5-finger states, pinch, palm tilt, and motion from 21 hand landmarks."""
    pts = [(float(p[0]), float(p[1])) for p in hands_landmarks[0]]
    wrist = pts[0]
    index_mcp, middle_mcp, ring_mcp, pinky_mcp = pts[5], pts[9], pts[13], pts[17]
    palm_size = max(_dist(wrist, middle_mcp), 1e-4)

    # Finger extension ratios relative to wrist -> PIP vs wrist -> TIP
    def finger_state(mcp_idx: int, pip_idx: int, tip_idx: int) -> str:
        d_pip = _dist(wrist, pts[pip_idx])
        d_tip = _dist(wrist, pts[tip_idx])
        if d_tip > d_pip * 1.13 and d_tip > palm_size * 1.25:
            return "up"
        if d_tip >= d_pip * 0.94:
            return "bent"
        return "down"

    index_s = finger_state(5, 6, 8)
    middle_s = finger_state(9, 10, 12)
    ring_s = finger_state(13, 14, 16)
    pinky_s = finger_state(17, 18, 20)

    # Thumb state: extended outward vs pinched to index/middle vs tucked
    thumb_tip = pts[4]
    pinch_index = _dist(thumb_tip, pts[8]) / palm_size
    pinch_middle = _dist(thumb_tip, pts[12]) / palm_size
    thumb_reach = _dist(thumb_tip, pinky_mcp) / palm_size
    thumb_out_index = _dist(thumb_tip, index_mcp) / palm_size

    if pinch_index < 0.42 or pinch_middle < 0.45:
        thumb_s = "pinch"
        if pinch_index < 0.42 and index_s != "down":
            index_s = "pinch"
        if pinch_middle < 0.45 and middle_s == "bent":
            middle_s = "pinch"
    elif thumb_reach > 1.05 or thumb_out_index > 0.65:
        thumb_s = "up"
    else:
        thumb_s = "down"

    # Spread between index and pinky
    spread_ratio = _dist(pts[8], pts[20]) / palm_size
    spread = "wide" if spread_ratio > 0.9 else ("tight" if spread_ratio < 0.45 else "normal")

    # Orientation: wrist -> middle_mcp vector
    dx = middle_mcp[0] - wrist[0]
    dy = middle_mcp[1] - wrist[1]
    if abs(dx) > abs(dy) * 1.3:
        orientation = "side"
    elif dy > 0.04:
        orientation = "down"
    else:
        orientation = "up"

    # Motion vs previous frame
    motion = "steady"
    if prev_landmarks and len(prev_landmarks) >= 21:
        pw = (float(prev_landmarks[0][0]), float(prev_landmarks[0][1]))
        mdx = wrist[0] - pw[0]
        mdy = wrist[1] - pw[1]
        if abs(mdx) > 0.055 and abs(mdx) >= abs(mdy):
            motion = "wave"
        elif mdy < -0.045:
            motion = "up"
        elif mdy > 0.045:
            motion = "down"
        elif math.hypot(mdx, mdy) > 0.03:
            motion = "circle"

    fingers = (thumb_s, index_s, middle_s, ring_s, pinky_s)
    up_count = sum(1 for f in (index_s, middle_s, ring_s, pinky_s) if f == "up")
    pose_name = _describe_shape(fingers, len(hands_landmarks) >= 2, orientation, motion)

    return {
        "fingers": fingers,
        "up_count": up_count,
        "spread": spread,
        "orientation": orientation,
        "motion": motion,
        "two_hands": len(hands_landmarks) >= 2,
        "wrist_y": wrist[1],
        "wrist_x": wrist[0],
        "pose_summary": pose_name,
        "feature_signature": round(
            (_dist(pts[8], wrist) + _dist(pts[12], wrist) + _dist(pts[16], wrist) + _dist(pts[20], wrist))
            / palm_size,
            3,
        ),
    }


def _describe_shape(
    fingers: Tuple[str, str, str, str, str],
    two_hands: bool,
    orientation: str,
    motion: str,
) -> str:
    t, i, m, r, p = fingers
    prefix = "Two Hands · " if two_hands else ""
    if t == "pinch" or i == "pinch":
        shape = "Pinch / O-Shape"
    elif i == "up" and m == "down" and r == "down" and p == "down":
        shape = "Index Finger Point"
    elif i == "up" and m == "up" and r == "down" and p == "down":
        shape = "Two-Finger V Shape"
    elif t == "up" and i == "up" and m == "up" and r == "down" and p == "down":
        shape = "3 Fingers Open"
    elif i == "up" and m == "up" and r == "up" and p == "up" and t == "down":
        shape = "4 Fingers Open"
    elif t == "up" and i == "up" and m == "up" and r == "up" and p == "up":
        shape = "Open Palm (5 Fingers)"
    elif t == "up" and i == "down" and m == "down" and r == "down" and p == "up":
        shape = "Thumb + Pinky (Call/Water)"
    elif t == "up" and i == "down" and m == "down" and r == "down" and p == "down":
        shape = "Thumbs-Down" if orientation == "down" else "Thumbs-Up"
    elif i == "down" and m == "down" and r == "down" and p == "down":
        shape = "Closed Fist"
    else:
        shape = "Curved / Bent Hand"
    motion_str = f" · {motion.capitalize()}" if motion != "steady" else ""
    return f"{prefix}{shape}{motion_str}"


def match_isl154_from_landmarks(
    hands_landmarks: List[List[Tuple[float, float]]],
    category: Optional[str] = None,
    prev_landmarks: Optional[List[Tuple[float, float]]] = None,
) -> Dict[str, Any]:
    if not hands_landmarks or len(hands_landmarks[0]) < 21 or not _SIGN_PROFILES:
        return {
            "sign": "NO_HAND_DETECTED",
            "confidence": 0.0,
            "is_valid": False,
            "hand_detected": False,
            "inference_mode": "MEDIAPIPE_ISL_154",
            "candidates": [],
            "all_probabilities": {},
        }

    desc = extract_hand_descriptor(hands_landmarks, prev_landmarks)
    cat_filter = (category or "").strip()
    if cat_filter.lower() in ("", "all", "all 154"):
        pool = _SIGN_PROFILES
    else:
        filtered = [sp for sp in _SIGN_PROFILES if sp[0].get("category", "").lower() == cat_filter.lower()]
        pool = filtered if filtered else _SIGN_PROFILES

    scored: List[Tuple[float, Dict[str, Any]]] = []
    obs_f = desc["fingers"]
    for idx, (sign_item, prof) in enumerate(pool):
        exp_f = prof["fingers"]
        # Weighted finger agreement (thumb/index/pinky carry strong semantic signal)
        weights = (1.1, 1.5, 1.2, 1.0, 1.3)
        finger_score = 0.0
        for w, of, ef in zip(weights, obs_f, exp_f):
            if of == ef:
                finger_score += w
            elif (of == "bent" and ef in ("up", "down")) or (ef == "bent" and of in ("up", "down")):
                finger_score += w * 0.45
        score = finger_score / sum(weights)

        if prof["two_hands"] == desc["two_hands"]:
            score += 0.14
        elif prof["two_hands"] and not desc["two_hands"]:
            score -= 0.08

        if prof["orientation"] == desc["orientation"]:
            score += 0.08

        if desc["motion"] != "steady":
            if prof["motion"] == desc["motion"]:
                score += 0.14
            elif prof["motion"] != "steady":
                score += 0.04

        # Exact semantic shape priority & zone matching (stable, deterministic, zero jitter)
        if prof["shape"] == "thumbs_up" and desc["fingers"] == ("up", "down", "down", "down", "down") and desc["orientation"] != "down":
            score += 0.22 if sign_item["name"] in ("Yes", "Good") else 0.12
        elif prof["shape"] == "thumbs_down" and desc["fingers"] == ("up", "down", "down", "down", "down") and desc["orientation"] == "down":
            score += 0.22 if sign_item["name"] in ("No", "Bad") else 0.12
        elif prof["shape"] == "shaka_phone" and desc["fingers"][0] == "up" and desc["fingers"][4] == "up" and desc["fingers"][1] == "down":
            score += 0.22 if sign_item["name"] in ("Water", "Phone / Mobile", "Call Me", "Drink") else 0.10
        elif prof["shape"] == "o_pinch" and desc["fingers"][0] == "pinch" and desc["fingers"][1] == "pinch" and desc["fingers"][2] == "down":
            score += 0.20 if "zero" in sign_item["name"].lower() or sign_item["name"] == "0" else 0.08
        elif prof["shape"] == "pinch" and desc["fingers"][0] == "pinch":
            score += 0.20 if sign_item["name"] in ("Food / Eat", "Rice", "Tea", "Hungry") else 0.10
        elif prof["shape"] == "one_index" and desc["up_count"] == 1 and desc["fingers"][1] == "up":
            score += 0.20 if "one" in sign_item["name"].lower() or sign_item["name"] in ("1", "Wait", "I / Me") else 0.08
        elif prof["shape"] == "two_v" and desc["up_count"] == 2 and desc["fingers"][1] == "up" and desc["fingers"][2] == "up":
            score += 0.20 if "two" in sign_item["name"].lower() or sign_item["name"] in ("2", "Walk", "Look / Watch") else 0.08
        elif prof["shape"] == "three" and desc["fingers"] == ("up", "up", "up", "down", "down"):
            score += 0.22 if "three" in sign_item["name"].lower() or sign_item["name"] == "3" else 0.08
        elif prof["shape"] == "four" and desc["fingers"] == ("down", "up", "up", "up", "up"):
            score += 0.22 if "four" in sign_item["name"].lower() or sign_item["name"] == "4" else 0.08
        elif prof["shape"] == "open_palm" and desc["fingers"] == ("up", "up", "up", "up", "up"):
            if desc["two_hands"] and prof["two_hands"]:
                score += 0.22 if sign_item["name"] in ("Hello / Namaste", "Home", "Hospital", "Help") else 0.14
            elif desc["motion"] == "wave" and prof["motion"] == "wave":
                score += 0.20 if sign_item["name"] in ("Hello / Namaste", "Bye / Goodbye") else 0.12
            elif desc["spread"] == "wide" and sign_item["name"] in ("Five", "5", "Stop", "Father", "Mother"):
                score += 0.18
        elif prof["shape"] == "fist" and desc["up_count"] == 0 and desc["fingers"][0] != "up":
            score += 0.18 if sign_item["name"] in ("Sorry", "Help", "Zero", "0", "Strong / Pain") else 0.08

        zone_bonus = 0.04 if (desc["wrist_y"] < 0.42 and any(k in sign_item.get("gestureHint", "").lower() for k in ("chin", "mouth", "forehead", "head", "ear", "cheek"))) else 0.0
        final_score = min(0.97, max(0.55, 0.56 + score * 0.30 + zone_bonus))
        scored.append((round(final_score, 3), sign_item))

    scored.sort(key=lambda item: item[0], reverse=True)
    top_conf, top_sign = scored[0]
    top_candidates = [
        {
            "sign": item["name"],
            "category": item["category"],
            "confidence": round(conf, 3),
        }
        for conf, item in scored[:6]
    ]

    return {
        "sign": top_sign["name"],
        "category": top_sign["category"],
        "confidence": round(float(top_conf), 3),
        "is_valid": True,
        "hand_detected": True,
        "inference_mode": "MEDIAPIPE_ISL_154",
        "pose_summary": desc["pose_summary"],
        "candidates": top_candidates,
        "all_probabilities": {c["sign"]: c["confidence"] for c in top_candidates},
        "landmarks": [[round(float(p[0]), 4), round(float(p[1]), 4)] for p in hands_landmarks[0]],
    }
