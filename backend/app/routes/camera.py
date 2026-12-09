import io
import time
import threading
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel
import qrcode
import qrcode.image.svg
from app.services.inference import inference_service
from app.utils.config import settings

router = APIRouter()

_camera_lock = threading.Lock()
_latest_camera_state = {
    "frame_id": 0,
    "updated_at": 0.0,
    "image": "",
    "prediction": None,
    "source": "phone",
}


class PhoneFramePayload(BaseModel):
    image: str
    source: Optional[str] = "phone"


@router.post("/camera/push")
def push_camera_frame(payload: PhoneFramePayload):
    if not payload.image:
        raise HTTPException(status_code=400, detail="Empty image frame.")

    prediction = inference_service.predict_image_base64(payload.image)
    with _camera_lock:
        _latest_camera_state["frame_id"] += 1
        _latest_camera_state["updated_at"] = time.time()
        _latest_camera_state["image"] = payload.image
        _latest_camera_state["prediction"] = prediction
        _latest_camera_state["source"] = payload.source or "phone"
        frame_id = _latest_camera_state["frame_id"]

    return {
        "status": "received",
        "frame_id": frame_id,
        "prediction": prediction,
    }


@router.get("/camera/latest")
def get_latest_camera_frame():
    with _camera_lock:
        age = time.time() - _latest_camera_state["updated_at"]
        active = _latest_camera_state["frame_id"] > 0 and age <= 5.0
        return {
            "active": active,
            "frame_id": _latest_camera_state["frame_id"],
            "age_seconds": round(age, 2) if _latest_camera_state["updated_at"] > 0 else None,
            "source": _latest_camera_state["source"],
            "image": _latest_camera_state["image"] if active else "",
            "prediction": _latest_camera_state["prediction"] if active else None,
        }


@router.post("/camera/clear")
def clear_camera_frame():
    with _camera_lock:
        _latest_camera_state["updated_at"] = 0.0
        _latest_camera_state["image"] = ""
        _latest_camera_state["prediction"] = None
    return {"status": "cleared"}


@router.get("/camera/qr.svg")
def get_camera_qr(url: Optional[str] = Query(default=None)):
    target = url or f"{settings.PUBLIC_ONLINE_URL.rstrip('/')}/camera"
    img = qrcode.make(target, image_factory=qrcode.image.svg.SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    return Response(content=buf.getvalue(), media_type="image/svg+xml")
