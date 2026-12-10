import json
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Any
import numpy as np
from app.services.inference import inference_service

router = APIRouter()

_PROCESSED_DIR = Path(__file__).resolve().parents[3] / "dataset_external_processed"
_CURATED_SAMPLE_FILES: Optional[List[Path]] = None


def _get_curated_samples() -> List[Path]:
    global _CURATED_SAMPLE_FILES
    if _CURATED_SAMPLE_FILES is not None:
        return _CURATED_SAMPLE_FILES

    picked: List[Path] = []
    if _PROCESSED_DIR.exists():
        for letter in ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"]:
            matches = sorted(_PROCESSED_DIR.glob(f"ext_{letter}_*.npy"))
            if matches:
                picked.append(matches[0])
    _CURATED_SAMPLE_FILES = picked
    return _CURATED_SAMPLE_FILES


class LandmarkPayload(BaseModel):
    landmarks: List[Any]
    timestamp: Optional[str] = None


class SequenceLandmarkPayload(BaseModel):
    sequence: List[Any]
    timestamp: Optional[str] = None


class ImageFramePayload(BaseModel):
    image: str
    timestamp: Optional[str] = None


class Isl154ImagePayload(BaseModel):
    image: str
    category: Optional[str] = None
    prev_landmarks: Optional[List[Any]] = None
    timestamp: Optional[str] = None


class Isl154LandmarkPayload(BaseModel):
    landmarks: List[Any]
    category: Optional[str] = None
    prev_landmarks: Optional[List[Any]] = None
    timestamp: Optional[str] = None


@router.post("/predict")
def predict_landmark(payload: LandmarkPayload):
    try:
        return inference_service.predict_frame(payload.landmarks)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/predict/sequence")
def predict_sequence_landmarks(payload: SequenceLandmarkPayload):
    try:
        return inference_service.predict_sequence(payload.sequence)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/predict/image")
def predict_image_frame(payload: ImageFramePayload):
    try:
        return inference_service.predict_image_base64(payload.image)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/predict/isl154/image")
def predict_isl154_image(payload: Isl154ImagePayload):
    try:
        return inference_service.predict_isl154_image_base64(
            payload.image,
            category=payload.category,
            prev_landmarks=payload.prev_landmarks,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/predict/isl154")
def predict_isl154_landmarks(payload: Isl154LandmarkPayload):
    try:
        return inference_service.predict_isl154_landmarks(
            payload.landmarks,
            category=payload.category,
            prev_landmarks=payload.prev_landmarks,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/samples/sequence/{index}")
def get_real_dataset_sample(index: int):
    samples = _get_curated_samples()
    if not samples:
        raise HTTPException(status_code=404, detail="No processed dataset samples available.")

    npy_path = samples[index % len(samples)]
    arr = np.load(str(npy_path))
    json_path = npy_path.with_suffix(".json")
    expected_sign = npy_path.stem.split("_")[1] if "_" in npy_path.stem else "UNKNOWN"
    if json_path.exists():
        try:
            expected_sign = json.loads(json_path.read_text()).get("sign", expected_sign)
        except Exception:
            pass

    # Extract 21 (x, y) normalized points from the middle frame for overlay plotting
    mid_frame = arr[len(arr) // 2].reshape(21, 2)
    min_xy = mid_frame.min(axis=0)
    max_xy = mid_frame.max(axis=0)
    span = np.maximum(max_xy - min_xy, 1e-4)
    vis_landmarks = (((mid_frame - min_xy) / span) * 0.6 + 0.2).tolist()

    prediction = inference_service.predict_sequence(arr.tolist())
    prediction["landmarks"] = vis_landmarks
    prediction["expected_sign"] = expected_sign
    prediction["sample_file"] = npy_path.name
    prediction["total_samples"] = len(samples)
    return prediction
