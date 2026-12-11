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


def _joint_straightness(
    a: Tuple[float, float], b: Tuple[float, float], c: Tuple[float, float]
) -> float:
    v1x, v1y = b[0] - a[0], b[1] - a[1]
    v2x, v2y = c[0] - b[0], c[1] - b[1]
    m1 = math.hypot(v1x, v1y)
    m2 = math.hypot(v2x, v2y)
    if m1 < 1e-5 or m2 < 1e-5:
        return 0.0
    return (v1x * v2x + v1y * v2y) / (m1 * m2)


def _derive_expected_pose(sign: Dict[str, Any]) -> Dict[str, Any]:
    name = (sign.get("name") or "").strip().lower()
    hint = f"{sign.get('gestureHint', '')} {sign.get('description', '')}".lower()

    two_hands = any(
        kw in hint
        for kw in (
            "both palm",
            "both hand",
            "both fist",
            "both index",
            "clap",
            "palm onto",
            "other palm",
            "opposite palm",
            "opposite open palm",
            "opposite flat palm",
            "opposite hand",
            "opposite two",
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
    elif "tap" in hint or "touch" in hint or "nod" in hint:
        motion = "tap"
    elif "raise" in hint or "upward" in hint or "rising" in hint:
        motion = "up"
    elif "lower" in hint or "downward" in hint or "drop" in hint:
        motion = "down"

    orientation = "up"
    if "point down" in hint or "palm down" in hint or "palms downward" in hint or "pat downward" in hint:
        orientation = "down"
    elif "sideways" in hint or "point left" in hint or "point right" in hint or "point forward" in hint:
        orientation = "side"

    fingers: Tuple[str, str, str, str, str] = ("bent", "bent", "bent", "down", "down")
    shape = "composite"
    core_priority = 0

    if name in ("number 0", "0", "zero") or "closed o" in hint:
        fingers = ("pinch", "pinch", "down", "down", "down")
        shape = "o_pinch"
        core_priority = 10
    elif name in ("number 1", "1", "one"):
        fingers = ("down", "up", "down", "down", "down")
        shape = "one_index"
        core_priority = 10
    elif name in ("number 2", "2", "two"):
        fingers = ("down", "up", "up", "down", "down")
        shape = "two_v"
        core_priority = 10
    elif name in ("number 3", "3", "three"):
        fingers = ("up", "up", "up", "down", "down")
        shape = "three"
        core_priority = 10
    elif name == "water":
        fingers = ("down", "up", "up", "up", "down")
        shape = "three_w"
        core_priority = 10
    elif name in ("number 4", "4", "four"):
        fingers = ("down", "up", "up", "up", "up")
        shape = "four"
        core_priority = 10
    elif name in ("number 5", "5", "five"):
        fingers = ("up", "up", "up", "up", "up")
        shape = "open_palm"
        core_priority = 10
    elif name == "number 6":
        fingers = ("pinch", "up", "up", "up", "pinch")
        shape = "six_pinky_pinch"
        core_priority = 10
    elif name == "number 7":
        fingers = ("pinch", "up", "up", "pinch", "up")
        shape = "seven_ring_pinch"
        core_priority = 10
    elif name == "number 8":
        fingers = ("pinch", "up", "pinch", "up", "up")
        shape = "eight_middle_pinch"
        core_priority = 10
    elif name in ("number 9", "okay"):
        fingers = ("pinch", "pinch", "up", "up", "up")
        shape = "nine_ok_pinch"
        core_priority = 10
    elif name == "number 10":
        fingers = ("up", "down", "down", "down", "down")
        shape = "thumbs_up"
        core_priority = 10
    elif name == "help":
        fingers = ("up", "down", "down", "down", "down")
        shape = "thumbs_up"
        core_priority = 9
    elif name == "hello / namaste":
        fingers = ("up", "up", "up", "up", "up")
        shape = "open_palm"
        motion = "wave"
        core_priority = 10
    elif name in ("sorry", "yes", "milk"):
        fingers = ("down", "down", "down", "down", "down")
        shape = "fist"
        core_priority = 9 if name in ("sorry", "yes") else 7
    elif name == "airport":
        fingers = ("up", "up", "down", "down", "up")
        shape = "ily_airplane"
        core_priority = 9
    elif name in ("call police", "phone / mobile", "call me", "why", "now", "today"):
        fingers = ("up", "down", "down", "down", "up")
        shape = "shaka_y"
        core_priority = 8 if name in ("call police", "now") else 6
    elif name == "stop":
        fingers = ("up", "up", "up", "up", "up")
        shape = "open_palm"
        core_priority = 8
    elif name in ("good", "thank you"):
        fingers = ("up", "up", "up", "up", "up")
        shape = "open_palm"
        core_priority = 7
    elif name == "bad":
        fingers = ("up", "up", "up", "up", "up")
        orientation = "down"
        shape = "flat_down"
        core_priority = 8
    elif name == "no":
        fingers = ("pinch", "pinch", "pinch", "down", "down")
        shape = "pinch"
        core_priority = 7
    elif name in ("food / eat", "tea", "number 20", "write"):
        fingers = ("pinch", "pinch", "pinch", "down", "down")
        shape = "pinch"
        core_priority = 9 if name == "food / eat" else 7
    elif "thumb up" in hint or ("thumb" in hint and "up" in hint):
        fingers = ("up", "down", "down", "down", "down")
        shape = "thumbs_up"
        core_priority = 6
    elif "thumb" in hint and "down" in hint:
        fingers = ("up", "down", "down", "down", "down")
        orientation = "down"
        shape = "thumbs_down"
        core_priority = 6
    elif "y-hand" in hint or "y shape" in hint or "pinky" in hint:
        fingers = ("up", "down", "down", "down", "up")
        shape = "shaka_y"
        core_priority = 5
    elif "fist" in hint or "closed hand" in hint:
        fingers = ("down", "down", "down", "down", "down")
        shape = "fist"
        core_priority = 6
    elif "pinch" in hint:
        fingers = ("pinch", "pinch", "pinch", "down", "down")
        shape = "pinch"
        core_priority = 6
    elif "two finger" in hint or "v shape" in hint or "v-fingers" in hint or "v-shaped" in hint:
        fingers = ("down", "up", "up", "down", "down")
        shape = "two_v"
        core_priority = 5
    elif "index finger" in hint or "point index" in hint:
        fingers = ("down", "up", "down", "down", "down")
        shape = "one_index"
        core_priority = 5
    elif "open palm" in hint or "flat palm" in hint or "flat hand" in hint or "all five" in hint:
        fingers = ("up", "up", "up", "up", "up")
        shape = "flat_down" if orientation == "down" else "open_palm"
        core_priority = 4
    elif "cup" in hint or "claw" in hint or "c-shape" in hint or "c-hand" in hint:
        fingers = ("up", "bent", "bent", "bent", "bent")
        shape = "cupped"
        core_priority = 5

    return {
        "fingers": fingers,
        "shape": shape,
        "two_hands": two_hands,
        "motion": motion,
        "orientation": orientation,
        "core_priority": core_priority,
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

    # Finger extension ratios relative to wrist -> PIP vs wrist -> TIP + joint bend cosine
    def finger_state(mcp_idx: int, pip_idx: int, tip_idx: int) -> str:
        dm = max(_dist(wrist, pts[mcp_idx]), palm_size * 0.65)
        d_pip = _dist(wrist, pts[pip_idx])
        d_tip = _dist(wrist, pts[tip_idx])
        cos_bend = _joint_straightness(pts[mcp_idx], pts[pip_idx], pts[tip_idx])
        if d_tip > d_pip * 1.07 and d_tip > dm * 1.24 and cos_bend > 0.15:
            return "up"
        if d_tip >= d_pip * 0.88 and cos_bend > -0.30:
            return "bent"
        return "down"

    index_s = finger_state(5, 6, 8)
    middle_s = finger_state(9, 10, 12)
    ring_s = finger_state(13, 14, 16)
    pinky_s = finger_state(17, 18, 20)

    # Thumb state: extended outward vs pinched to any fingertip vs tucked
    thumb_tip = pts[4]
    pinch_index = _dist(thumb_tip, pts[8]) / palm_size
    pinch_middle = _dist(thumb_tip, pts[12]) / palm_size
    pinch_ring = _dist(thumb_tip, pts[16]) / palm_size
    pinch_pinky = _dist(thumb_tip, pts[20]) / palm_size
    thumb_out_ring = _dist(thumb_tip, ring_mcp) / palm_size
    thumb_reach = _dist(thumb_tip, pinky_mcp) / palm_size
    thumb_out_index = _dist(thumb_tip, index_mcp) / palm_size
    thumb_straight = _joint_straightness(pts[1], pts[2], pts[4])

    active_pinch_target: Optional[str] = None
    if pinch_pinky < 0.44 and pinky_s != "down" and index_s == "up" and middle_s == "up" and ring_s == "up":
        thumb_s = "pinch"
        active_pinch_target = "pinky"
        pinky_s = "pinch"
    elif pinch_ring < 0.44 and ring_s != "down" and index_s == "up" and middle_s == "up" and pinky_s == "up":
        thumb_s = "pinch"
        active_pinch_target = "ring"
        ring_s = "pinch"
    elif pinch_middle < 0.44 and middle_s != "down" and index_s == "up" and ring_s == "up" and pinky_s == "up":
        thumb_s = "pinch"
        active_pinch_target = "middle"
        middle_s = "pinch"
    elif pinch_index < 0.44 and index_s != "down" and middle_s == "up" and ring_s == "up" and pinky_s == "up":
        thumb_s = "pinch"
        active_pinch_target = "index"
        index_s = "pinch"
    elif pinch_index < 0.36 and index_s != "up" and middle_s != "up" and ring_s != "up" and pinky_s != "up":
        thumb_s = "pinch"
        active_pinch_target = "index"
        index_s = "pinch"
    elif (thumb_out_ring > 0.85 or thumb_reach > 1.05 or (thumb_out_index > 0.68 and thumb_out_ring > 0.72)) and thumb_straight > 0.1:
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
    if thumb_s == "up" and up_count == 0 and pinky_s != "up":
        detected_shape = "thumbs_down" if orientation == "down" else "thumbs_up"
    elif up_count == 0 and thumb_s == "down" and active_pinch_target is None:
        detected_shape = "fist"
    elif active_pinch_target == "pinky" and index_s == "up" and middle_s == "up" and ring_s == "up":
        detected_shape = "six_pinky_pinch"
    elif active_pinch_target == "ring" and index_s == "up" and middle_s == "up" and pinky_s == "up":
        detected_shape = "seven_ring_pinch"
    elif active_pinch_target == "middle" and index_s == "up" and ring_s == "up" and pinky_s == "up":
        detected_shape = "eight_middle_pinch"
    elif active_pinch_target == "index" and middle_s == "up" and ring_s == "up" and pinky_s == "up":
        detected_shape = "nine_ok_pinch"
    elif thumb_s == "pinch" and middle_s != "up" and ring_s != "up" and pinky_s != "up" and pinch_middle >= 0.46:
        detected_shape = "o_pinch"
    elif thumb_s == "pinch":
        detected_shape = "pinch"
    elif index_s == "up" and middle_s != "up" and ring_s != "up" and pinky_s != "up" and thumb_s == "down":
        detected_shape = "one_index"
    elif index_s == "up" and middle_s == "up" and ring_s != "up" and pinky_s != "up" and thumb_s == "down":
        detected_shape = "two_v"
    elif thumb_s == "up" and index_s == "up" and middle_s == "up" and ring_s != "up" and pinky_s != "up":
        detected_shape = "three"
    elif thumb_s == "down" and index_s == "up" and middle_s == "up" and ring_s == "up" and pinky_s != "up":
        detected_shape = "three_w"
    elif thumb_s == "down" and up_count == 4:
        detected_shape = "four"
    elif thumb_s == "up" and up_count == 4:
        detected_shape = "flat_down" if orientation == "down" else "open_palm"
    elif thumb_s == "up" and index_s != "up" and middle_s != "up" and ring_s != "up" and pinky_s == "up":
        detected_shape = "shaka_y"
    elif thumb_s == "up" and index_s == "up" and middle_s != "up" and ring_s != "up" and pinky_s == "up":
        detected_shape = "ily_airplane"
    else:
        detected_shape = "composite"

    pose_name = _describe_shape(fingers, len(hands_landmarks) >= 2, orientation, motion)

    return {
        "fingers": fingers,
        "detected_shape": detected_shape,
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
        weights = (1.15, 1.5, 1.25, 1.05, 1.35)
        finger_score = 0.0
        for w, of, ef in zip(weights, obs_f, exp_f):
            if of == ef:
                finger_score += w
            elif of == "bent" or ef == "bent":
                finger_score += w * 0.4
        score = finger_score / sum(weights)

        if prof["two_hands"] == desc["two_hands"]:
            score += 0.14
        elif prof["two_hands"] and not desc["two_hands"]:
            score -= 0.12

        if prof["orientation"] == desc["orientation"]:
            score += 0.08

        if desc["motion"] != "steady":
            if prof["motion"] == desc["motion"]:
                score += 0.14

        detected_shape = desc["detected_shape"]
        if prof["shape"] == detected_shape:
            score += 0.35 + prof.get("core_priority", 0) * 0.025
            if detected_shape == "open_palm":
                if desc["two_hands"] and sign_item["name"] == "Hello / Namaste":
                    score += 0.25
                elif desc["motion"] == "wave" and sign_item["name"] == "Hello / Namaste":
                    score += 0.25
                elif not desc["two_hands"] and desc["motion"] != "wave" and sign_item["name"] == "Number 5":
                    score += 0.22
            elif detected_shape == "fist":
                if desc["motion"] == "circle" and sign_item["name"] == "Sorry":
                    score += 0.22
                elif sign_item["name"] == "Yes":
                    score += 0.18
            elif detected_shape == "thumbs_up":
                if desc["two_hands"] and sign_item["name"] == "Help":
                    score += 0.28
                elif not desc["two_hands"] and sign_item["name"] == "Number 10":
                    score += 0.20
            elif detected_shape == "nine_ok_pinch":
                if cat_filter.lower() == "basic" and sign_item["name"] == "Number 9":
                    score += 0.20
                elif sign_item["name"] == "Okay":
                    score += 0.18
        elif prof["shape"] == "composite":
            score -= 0.12

        zone_bonus = 0.04 if (desc["wrist_y"] < 0.42 and any(k in sign_item.get("gestureHint", "").lower() for k in ("chin", "mouth", "forehead", "head", "ear", "cheek"))) else 0.0
        raw_rank = score + zone_bonus
        final_score = min(0.98, max(0.55, 0.52 + raw_rank * 0.20))
        scored.append((raw_rank, round(final_score, 3), sign_item))

    scored.sort(key=lambda item: item[0], reverse=True)
    _, top_conf, top_sign = scored[0]
    top_candidates = [
        {
            "sign": item["name"],
            "category": item["category"],
            "confidence": round(conf, 3),
        }
        for _, conf, item in scored[:6]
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
