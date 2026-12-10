import os
import base64
from pathlib import Path

_SCRATCH_KERAS = Path(__file__).resolve().parents[3] / "scratch" / ".keras"
_SCRATCH_KERAS.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("KERAS_HOME", str(_SCRATCH_KERAS))

import numpy as np
import tensorflow as tf
from app.services.preprocessing import normalize_landmarks, preprocess_sequence
from app.services.isl154_matcher import match_isl154_from_landmarks
from app.utils.config import settings

try:
    import cv2
    import mediapipe as mp
except ImportError:
    cv2 = None
    mp = None


_SHARED_HAND_LANDMARKER = None
_SHARED_MULTI_HAND_LANDMARKER = None


class InferenceService:
    def __init__(self):
        self.model = None
        self._predict_fn = None
        self.inference_mode = "UNINITIALIZED"
        self.model_name = ""
        self.class_names = list(settings.SIGNS_EXTERNAL)
        self._load_model()

    def _resolve_model_path(self, configured_path: str, filename: str) -> Path:
        local_models_dir = Path(__file__).parent.parent / "models"
        candidate = Path(configured_path)
        if candidate.exists():
            return candidate
        repo_root = Path(__file__).parent.parent.parent.parent
        repo_candidate = repo_root / configured_path
        if repo_candidate.exists():
            return repo_candidate
        return local_models_dir / filename

    def _assign_classes_for_model(self, model_mode: str):
        num_outputs = int(self.model.output_shape[-1]) if self.model is not None else 0
        if model_mode == "REAL_MODEL_EXTERNAL" and num_outputs == 11:
            self.class_names = list(settings.SIGNS_EXTERNAL)
        elif model_mode == "REAL_MODEL_10" and num_outputs == 10:
            self.class_names = list(settings.SIGNS_10)
        elif model_mode == "REAL_MODEL_10" and num_outputs == 11:
            self.class_names = list(settings.SIGNS_EXTERNAL)
        elif num_outputs == 27:
            self.class_names = list(settings.SIGNS)
        elif num_outputs == 26:
            self.class_names = [chr(65 + i) for i in range(26)]
        else:
            self.class_names = [chr(65 + i) for i in range(num_outputs)]

    def _load_model(self):
        ext_model_path = self._resolve_model_path(settings.MODEL_PATH, "isl_external_model.keras")
        model_10_path = self._resolve_model_path(settings.MODEL_10_PATH, "isl_sign_model_10.keras")
        model_27_path = self._resolve_model_path(settings.MODEL_27_PATH, "isl_sign_model.keras")

        candidates = [
            (ext_model_path, "REAL_MODEL_EXTERNAL"),
            (model_10_path, "REAL_MODEL_10"),
            (model_27_path, "REAL_MODEL_27"),
        ]

        for path, mode in candidates:
            if path.exists():
                self.model = tf.keras.models.load_model(str(path), compile=False)
                self.inference_mode = mode
                self.model_name = path.name
                self._assign_classes_for_model(mode)
                self._predict_fn = tf.function(
                    lambda x: self.model(x, training=False),
                    reduce_retracing=True,
                )
                # Warm up graph once so first live request has zero retracing delay
                _ = self._predict_fn(tf.zeros((1, 15, 42), dtype=tf.float32))
                print(f"Loaded {mode} from {path} ({len(self.class_names)} classes)")
                return

        raise RuntimeError(
            "No trained Keras model weights found in backend/app/models/. Real model inference is required."
        )

    def _get_hand_landmarker(self):
        global _SHARED_HAND_LANDMARKER
        if _SHARED_HAND_LANDMARKER is not None:
            return _SHARED_HAND_LANDMARKER
        if mp is None or cv2 is None:
            return None

        repo_root = Path(__file__).parent.parent.parent.parent
        task_path = repo_root / "data_external" / "hand_landmarker.task"
        if not task_path.exists():
            return None

        base_options = mp.tasks.BaseOptions(model_asset_path=str(task_path))
        options = mp.tasks.vision.HandLandmarkerOptions(
            base_options=base_options,
            num_hands=1,
            min_hand_detection_confidence=0.45,
            min_hand_presence_confidence=0.45,
            min_tracking_confidence=0.45,
        )
        _SHARED_HAND_LANDMARKER = mp.tasks.vision.HandLandmarker.create_from_options(options)
        return _SHARED_HAND_LANDMARKER

    def _get_multi_hand_landmarker(self):
        global _SHARED_MULTI_HAND_LANDMARKER
        if _SHARED_MULTI_HAND_LANDMARKER is not None:
            return _SHARED_MULTI_HAND_LANDMARKER
        if mp is None or cv2 is None:
            return None

        repo_root = Path(__file__).parent.parent.parent.parent
        task_path = repo_root / "data_external" / "hand_landmarker.task"
        if not task_path.exists():
            return None

        base_options = mp.tasks.BaseOptions(model_asset_path=str(task_path))
        options = mp.tasks.vision.HandLandmarkerOptions(
            base_options=base_options,
            num_hands=2,
            min_hand_detection_confidence=0.35,
            min_hand_presence_confidence=0.35,
            min_tracking_confidence=0.35,
        )
        _SHARED_MULTI_HAND_LANDMARKER = mp.tasks.vision.HandLandmarker.create_from_options(options)
        return _SHARED_MULTI_HAND_LANDMARKER

    def _empty_result(self, include_landmarks: bool = False, message: str = "") -> dict:
        res = {
            "sign": "NO_HAND_DETECTED",
            "confidence": 0.0,
            "is_valid": False,
            "hand_detected": False,
            "inference_mode": self.inference_mode,
            "all_probabilities": {},
        }
        if include_landmarks:
            res["landmarks"] = []
        if message:
            res["message"] = message
        return res

    def _run_tensor_inference(self, input_tensor: np.ndarray) -> dict:
        if self.model is None or self._predict_fn is None:
            raise RuntimeError("Trained Keras model is not loaded.")

        preds = self._predict_fn(tf.convert_to_tensor(input_tensor, dtype=tf.float32)).numpy()[0]
        top_idx = int(np.argmax(preds))
        confidence = float(preds[top_idx])
        sign = self.class_names[top_idx] if top_idx < len(self.class_names) else "UNKNOWN"

        return {
            "sign": sign,
            "confidence": confidence,
            "is_valid": True,
            "hand_detected": True,
            "inference_mode": self.inference_mode,
            "all_probabilities": {
                self.class_names[i]: float(preds[i])
                for i in range(min(len(preds), len(self.class_names)))
            },
        }

    def predict_frame(self, landmarks_list: list) -> dict:
        if landmarks_list is None or len(landmarks_list) == 0:
            return self._empty_result()

        norm_feats = normalize_landmarks(landmarks_list)
        seq_tensor = np.tile(norm_feats, (15, 1)).astype(np.float32)
        input_tensor = np.expand_dims(seq_tensor, axis=0)
        return self._run_tensor_inference(input_tensor)

    def predict_landmarks(self, landmarks_list: list) -> dict:
        return self.predict_frame(landmarks_list)

    def predict_sequence(self, sequence_landmarks: list) -> dict:
        if sequence_landmarks is None or len(sequence_landmarks) == 0:
            return self._empty_result()

        processed_seq = preprocess_sequence(sequence_landmarks, seq_length=15)
        input_tensor = np.expand_dims(processed_seq, axis=0)
        return self._run_tensor_inference(input_tensor)

    def predict_image_base64(self, image_b64: str) -> dict:
        if not image_b64:
            return self._empty_result(include_landmarks=True, message="Empty image payload.")

        landmarker = self._get_hand_landmarker()
        if landmarker is None or cv2 is None or mp is None:
            raise RuntimeError("MediaPipe HandLandmarker is unavailable on the server.")

        encoded = image_b64.split(",", 1)[1] if "," in image_b64 else image_b64
        img_bytes = base64.b64decode(encoded)
        np_arr = np.frombuffer(img_bytes, dtype=np.uint8)
        bgr_img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if bgr_img is None:
            raise ValueError("Could not decode image bytes.")

        rgb_img = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_img)
        results = landmarker.detect(mp_image)

        if not results.hand_landmarks:
            return self._empty_result(
                include_landmarks=True,
                message="No hand detected in frame. Position one hand clearly in front of the camera.",
            )

        hand_lm = results.hand_landmarks[0]
        raw_landmarks = [[float(lm.x), float(lm.y)] for lm in hand_lm]
        prediction = self.predict_frame(raw_landmarks)
        prediction["landmarks"] = raw_landmarks
        prediction["hand_detected"] = True
        return prediction

    def predict_isl154_landmarks(
        self,
        landmarks_list: list,
        category: str = None,
        prev_landmarks: list = None,
    ) -> dict:
        if not landmarks_list or len(landmarks_list) < 21:
            return self._empty_result(include_landmarks=True)
        # Accept flat [42] or [[x, y], ...] [21, 2]
        if not isinstance(landmarks_list[0], (list, tuple)):
            pts = [[float(landmarks_list[i]), float(landmarks_list[i + 1])] for i in range(0, len(landmarks_list) - 1, 2)]
        else:
            pts = [[float(p[0]), float(p[1])] for p in landmarks_list]
        prev_pts = None
        if prev_landmarks and len(prev_landmarks) >= 21:
            if not isinstance(prev_landmarks[0], (list, tuple)):
                prev_pts = [[float(prev_landmarks[i]), float(prev_landmarks[i + 1])] for i in range(0, len(prev_landmarks) - 1, 2)]
            else:
                prev_pts = [[float(p[0]), float(p[1])] for p in prev_landmarks]
        return match_isl154_from_landmarks([pts], category=category, prev_landmarks=prev_pts)

    def predict_isl154_image_base64(
        self,
        image_b64: str,
        category: str = None,
        prev_landmarks: list = None,
    ) -> dict:
        if not image_b64:
            return self._empty_result(include_landmarks=True, message="Empty image payload.")

        landmarker = self._get_multi_hand_landmarker() or self._get_hand_landmarker()
        if landmarker is None or cv2 is None or mp is None:
            raise RuntimeError("MediaPipe HandLandmarker is unavailable on the server.")

        encoded = image_b64.split(",", 1)[1] if "," in image_b64 else image_b64
        img_bytes = base64.b64decode(encoded)
        np_arr = np.frombuffer(img_bytes, dtype=np.uint8)
        bgr_img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if bgr_img is None:
            raise ValueError("Could not decode image bytes.")

        rgb_img = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_img)
        results = landmarker.detect(mp_image)

        if not results.hand_landmarks:
            return self._empty_result(
                include_landmarks=True,
                message="No hand detected. Show your hand clearly in front of the camera.",
            )

        hands = [
            [(float(lm.x), float(lm.y)) for lm in hand_lm]
            for hand_lm in results.hand_landmarks
        ]
        prev_pts = None
        if prev_landmarks and len(prev_landmarks) >= 21:
            prev_pts = [(float(p[0]), float(p[1])) for p in prev_landmarks]

        res = match_isl154_from_landmarks(hands, category=category, prev_landmarks=prev_pts)
        res["hand_count"] = len(hands)
        return res


inference_service = InferenceService()
