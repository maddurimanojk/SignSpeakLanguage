import json
import os
import threading
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Body, HTTPException, Query

router = APIRouter()

_LOCK = threading.Lock()
_DATA_DIR = Path(__file__).resolve().parents[1] / "data"
_HISTORY_FILE = _DATA_DIR / "history_store.json"
_MANIFEST_FILE = _DATA_DIR / "manifest_store.json"
_CLOUD_HISTORY_URL = "https://sign-speak-language.vercel.app/api/history"
_CLOUD_MANIFEST_URL = "https://sign-speak-language.vercel.app/api/manifest"
_DEFAULT_ROOM = "signspeak-shared"
_MAX_RECORDS = 500
_MAX_TOMBSTONES = 500


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _sanitize_room(raw: Optional[str]) -> str:
    cleaned = "".join(ch if (ch.isalnum() or ch in ("_", "-")) else "_" for ch in (raw or _DEFAULT_ROOM).strip().lower())
    return cleaned or _DEFAULT_ROOM


def _read_json(path: Path, default_value: Dict[str, Any]) -> Dict[str, Any]:
    if not path.exists():
        return dict(default_value)
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return dict(default_value)


def _write_json(path: Path, payload: Dict[str, Any]) -> None:
    _DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def _normalize_record(raw: Dict[str, Any], fallback_source: str = "localhost") -> Optional[Dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    sentence = str(raw.get("sentence") or raw.get("translation") or "").strip()
    if not sentence:
        return None
    now = _now_iso()
    date_time = str(raw.get("dateTime") or raw.get("createdAt") or now)
    rec_id = str(raw.get("id") or f"rec_{int(datetime.now().timestamp() * 1000)}")
    return {
        "id": rec_id,
        "userId": str(raw.get("userId") or "local_guest"),
        "dateTime": date_time,
        "sentence": sentence,
        "confidence": float(raw.get("confidence", 0.8) or 0.8),
        "durationSeconds": float(raw.get("durationSeconds", 2.0) or 2.0),
        "signCount": int(raw.get("signCount") or len(sentence.split())),
        "status": str(raw.get("status") or "Completed"),
        "source": str(raw.get("source") or fallback_source),
        "updatedAt": str(raw.get("updatedAt") or date_time),
    }


def _merge_records(existing: List[Dict[str, Any]], incoming: List[Dict[str, Any]], deleted: set) -> List[Dict[str, Any]]:
    by_id: Dict[str, Dict[str, Any]] = {}
    for item in existing:
        if isinstance(item, dict) and item.get("id") and item["id"] not in deleted:
            by_id[item["id"]] = item
    for raw in incoming:
        rec = _normalize_record(raw)
        if not rec or rec["id"] in deleted:
            continue
        prev = by_id.get(rec["id"])
        if not prev or str(rec.get("updatedAt", "")) >= str(prev.get("updatedAt", "")):
            by_id[rec["id"]] = rec
    ordered = sorted(by_id.values(), key=lambda r: str(r.get("dateTime", "")), reverse=True)
    return ordered[:_MAX_RECORDS]


def _mirror_cloud_async(url: str, method: str = "POST", payload: Optional[Dict[str, Any]] = None) -> None:
    if os.getenv("SIGNSPEAK_DISABLE_CLOUD_MIRROR") == "1":
        return

    def _worker():
        try:
            data = json.dumps(payload).encode("utf-8") if payload is not None else None
            headers = {"Content-Type": "application/json"} if data is not None else {}
            req = urllib.request.Request(url, data=data, headers=headers, method=method)
            with urllib.request.urlopen(req, timeout=2.5):
                pass
        except Exception:
            pass

    threading.Thread(target=_worker, daemon=True).start()


@router.get("/history")
def get_history(room: str = Query(default=_DEFAULT_ROOM)):
    safe_room = _sanitize_room(room)
    with _LOCK:
        store = _read_json(_HISTORY_FILE, {})
        room_state = store.get(safe_room, {"records": [], "deletedIds": [], "updatedAt": _now_iso()})
        return {
            "status": "ok",
            "room": safe_room,
            "storage_mode": "localhost_json",
            "count": len(room_state.get("records", [])),
            "records": room_state.get("records", []),
            "deletedIds": room_state.get("deletedIds", []),
            "updated_at": room_state.get("updatedAt", _now_iso()),
        }


@router.post("/history")
def sync_history(payload: Dict[str, Any] = Body(default_factory=dict)):
    safe_room = _sanitize_room(payload.get("room"))
    with _LOCK:
        store = _read_json(_HISTORY_FILE, {})
        room_state = store.get(safe_room, {"records": [], "deletedIds": [], "updatedAt": _now_iso()})
        existing_records = room_state.get("records", [])
        existing_deleted = list(room_state.get("deletedIds", []))

        if payload.get("clearAll"):
            deleted_ids = list(dict.fromkeys(existing_deleted + [r.get("id") for r in existing_records if r.get("id")]))[
                -_MAX_TOMBSTONES:
            ]
            next_state = {"records": [], "deletedIds": deleted_ids, "updatedAt": _now_iso()}
            store[safe_room] = next_state
            _write_json(_HISTORY_FILE, store)
            _mirror_cloud_async(_CLOUD_HISTORY_URL, "POST", {"room": safe_room, "clearAll": True})
            return {
                "status": "ok",
                "synced": True,
                "room": safe_room,
                "storage_mode": "localhost_json",
                "count": 0,
                "records": [],
                "deletedIds": deleted_ids,
                "updated_at": next_state["updatedAt"],
            }

        incoming_deleted = [str(x) for x in payload.get("deletedIds", []) if x]
        merged_deleted = list(dict.fromkeys(existing_deleted + incoming_deleted))[-_MAX_TOMBSTONES:]
        deleted_set = set(merged_deleted)

        batch: List[Dict[str, Any]] = []
        default_src = str(payload.get("source") or "localhost")
        if isinstance(payload.get("record"), dict):
            rec = dict(payload["record"])
            rec.setdefault("source", default_src)
            batch.append(rec)
            if rec.get("id"):
                deleted_set.discard(str(rec["id"]))
        if isinstance(payload.get("records"), list):
            for item in payload["records"]:
                if isinstance(item, dict):
                    rec = dict(item)
                    rec.setdefault("source", default_src)
                    batch.append(rec)

        merged_records = _merge_records(existing_records, batch, deleted_set)
        next_state = {
            "records": merged_records,
            "deletedIds": list(deleted_set),
            "updatedAt": _now_iso(),
        }
        store[safe_room] = next_state
        _write_json(_HISTORY_FILE, store)

    _mirror_cloud_async(
        _CLOUD_HISTORY_URL,
        "POST",
        {"room": safe_room, "records": merged_records, "deletedIds": list(deleted_set)},
    )
    return {
        "status": "ok",
        "synced": True,
        "room": safe_room,
        "storage_mode": "localhost_json",
        "count": len(merged_records),
        "records": merged_records,
        "deletedIds": list(deleted_set),
        "updated_at": next_state["updatedAt"],
    }


@router.delete("/history")
def delete_history(
    id: Optional[str] = Query(default=None),
    all: bool = Query(default=False),
    room: str = Query(default=_DEFAULT_ROOM),
):
    safe_room = _sanitize_room(room)
    if not all and not id:
        raise HTTPException(status_code=400, detail="Provide ?id=<recordId> or ?all=true")

    with _LOCK:
        store = _read_json(_HISTORY_FILE, {})
        room_state = store.get(safe_room, {"records": [], "deletedIds": [], "updatedAt": _now_iso()})
        existing_records = room_state.get("records", [])
        existing_deleted = list(room_state.get("deletedIds", []))

        if all:
            next_deleted = list(
                dict.fromkeys(existing_deleted + [r.get("id") for r in existing_records if r.get("id")])
            )[-_MAX_TOMBSTONES:]
            next_records: List[Dict[str, Any]] = []
        else:
            next_records = [r for r in existing_records if r.get("id") != id]
            next_deleted = list(dict.fromkeys(existing_deleted + [id]))[-_MAX_TOMBSTONES:]

        next_state = {"records": next_records, "deletedIds": next_deleted, "updatedAt": _now_iso()}
        store[safe_room] = next_state
        _write_json(_HISTORY_FILE, store)

    if all:
        _mirror_cloud_async(f"{_CLOUD_HISTORY_URL}?room={safe_room}&all=true", "DELETE")
    else:
        _mirror_cloud_async(f"{_CLOUD_HISTORY_URL}?room={safe_room}&id={id}", "DELETE")

    return {
        "status": "ok",
        "synced": True,
        "room": safe_room,
        "storage_mode": "localhost_json",
        "count": len(next_records),
        "records": next_records,
        "deletedIds": next_deleted,
        "updated_at": next_state["updatedAt"],
    }


@router.get("/manifest")
def get_manifest():
    default_manifest = {
        "version": "1.0.17",
        "appRevision": 17,
        "syncSource": "localhost",
        "cloudUrl": "https://sign-speak-language.vercel.app",
        "cloudApiUrl": "https://sign-speak-language.vercel.app/api",
        "expoUrl": "exp://127.0.0.1:8081",
        "signCount": 200,
        "wirelessSyncEnabled": True,
        "message": "Localhost & Wireless Sync Active",
        "updatedAt": _now_iso(),
    }
    with _LOCK:
        stored = _read_json(_MANIFEST_FILE, default_manifest)
        return {"status": "ok", "storage_mode": "localhost_json", **default_manifest, **stored}


@router.post("/manifest")
def update_manifest(payload: Dict[str, Any] = Body(default_factory=dict)):
    with _LOCK:
        current = _read_json(_MANIFEST_FILE, {"appRevision": 17})
        next_manifest = {
            **current,
            **payload,
            "appRevision": int(payload.get("appRevision") or (int(current.get("appRevision", 17)) + 1)),
            "updatedAt": _now_iso(),
        }
        _write_json(_MANIFEST_FILE, next_manifest)
    _mirror_cloud_async(_CLOUD_MANIFEST_URL, "POST", next_manifest)
    return {"status": "ok", "synced": True, **next_manifest}
