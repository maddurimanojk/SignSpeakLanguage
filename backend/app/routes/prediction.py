from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Any
from app.services.inference import inference_service

router = APIRouter()


class LandmarkPayload(BaseModel):
    landmarks: List[Any]
    timestamp: Optional[str] = None


class SequenceLandmarkPayload(BaseModel):
    sequence: List[Any]
    timestamp: Optional[str] = None


class ImageFramePayload(BaseModel):
    image: str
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
