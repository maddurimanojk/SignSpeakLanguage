from fastapi import APIRouter
from app.services.inference import inference_service
from app.utils.config import settings

router = APIRouter()


@router.get("/health")
def health_check():
    class_mapping = {idx: sign for idx, sign in enumerate(inference_service.class_names)}
    model_loaded = inference_service.model is not None and inference_service.inference_mode.startswith("REAL_MODEL")

    return {
        "status": "healthy",
        "service": "SignSpeak AI Backend API",
        "version": "1.0.0",
        "model_loaded": model_loaded,
        "inference_mode": inference_service.inference_mode,
        "model_name": inference_service.model_name or "isl_external_model.keras",
        "classes_count": len(inference_service.class_names),
        "supported_signs_count": len(inference_service.class_names),
        "supported_signs": inference_service.class_names,
        "class_index_mapping": class_mapping,
        "public_url": settings.PUBLIC_ONLINE_URL,
    }
