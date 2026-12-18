import os
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from app.utils.config import settings
from app.routes import health, prediction, feedback, session, camera, history

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="FastAPI Backend for SignSpeak AI - Real-time ISL to Speech Translation",
)

# Production CORS configuration
origins = settings.ALLOWED_ORIGINS if settings.ALLOWED_ORIGINS else ["*"]
local_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]
all_origins = list(set(origins + local_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=all_origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?|https://[a-z0-9-]+\.(trycloudflare\.com|vercel\.app|onrender\.com|up\.railway\.app|hf\.space)|capacitor://localhost|ionic://localhost",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_permissions_policy_header(request: Request, call_next):
    response = await call_next(request)
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), display-capture=(self)"
    return response

# Include API routes
app.include_router(health.router, tags=["Health Check"])
app.include_router(prediction.router, tags=["AI Inference"])
app.include_router(feedback.router, tags=["Research Feedback"])
app.include_router(session.router, tags=["User Session"])
app.include_router(camera.router, tags=["Wireless Camera Bridge"])
app.include_router(history.router, tags=["Wireless History Sync"])

WEB_DIST_DIR = Path(__file__).resolve().parents[2] / "web" / "dist"
WEB_ASSETS_DIR = WEB_DIST_DIR / "assets"
WEB_INDEX_HTML = WEB_DIST_DIR / "index.html"

if WEB_ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(WEB_ASSETS_DIR)), name="web-assets")


@app.get("/")
def root(request: Request):
    accept_header = request.headers.get("accept", "")
    if "text/html" in accept_header and WEB_INDEX_HTML.exists():
        return FileResponse(str(WEB_INDEX_HTML))
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs": "/docs",
        "health": "/health",
        "web": "/",
    }


DOWNLOADS_DIR = Path(__file__).resolve().parents[1] / "downloads"


def _serve_apk_file(filename: str, method: str = "GET"):
    apk_path = DOWNLOADS_DIR / filename
    if apk_path.exists():
        headers = {
            "Content-Length": str(apk_path.stat().st_size),
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "Pragma": "no-cache",
        }
        if method == "HEAD":
            return Response(
                status_code=200,
                media_type="application/vnd.android.package-archive",
                headers=headers,
            )
        return FileResponse(
            str(apk_path),
            media_type="application/vnd.android.package-archive",
            filename=filename,
            headers=headers,
        )
    raise HTTPException(status_code=404, detail="APK not built yet")


@app.api_route("/download/SignSpeak-AI.apk", methods=["GET", "HEAD"], include_in_schema=False)
def download_android_apk(request: Request):
    return _serve_apk_file("SignSpeak-AI.apk", request.method)


@app.api_route("/download/SignSpeak-Expo.apk", methods=["GET", "HEAD"], include_in_schema=False)
def download_expo_apk(request: Request):
    return _serve_apk_file("SignSpeak-Expo.apk", request.method)


@app.get("/mobile", include_in_schema=False)
def mobile_download_page():
    apk_path = DOWNLOADS_DIR / "SignSpeak-Expo.apk"
    size_mb = round(apk_path.stat().st_size / (1024 * 1024), 1) if apk_path.exists() else 0
    return HTMLResponse(
        f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>SignSpeak AI Mobile Download</title>
  <style>
    body {{ margin:0; font-family:system-ui,-apple-system,sans-serif; background:#0F172A; color:#F8FAFC; padding:24px; display:flex; min-height:100vh; align-items:center; justify-content:center; }}
    .card {{ max-width:440px; width:100%; background:#1E293B; border:1px solid #334155; border-radius:20px; padding:24px; text-align:center; }}
    .btn {{ display:block; background:#3B82F6; color:#fff; text-decoration:none; font-weight:800; padding:16px; border-radius:14px; font-size:16px; margin:18px 0; }}
    .sub {{ color:#94A3B8; font-size:13px; line-height:1.5; text-align:left; }}
    .tag {{ display:inline-block; background:rgba(16,185,129,.15); color:#10B981; font-size:12px; font-weight:700; padding:4px 10px; border-radius:999px; margin-bottom:10px; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="tag">Android APK Ready · {size_mb} MB</div>
    <h1 style="margin:6px 0;font-size:24px;">SignSpeak AI Mobile</h1>
    <p style="color:#CBD5E1;font-size:14px;">154 Real-Life ISL Signs (No Alphabetics), Visual Hand Diagrams, Voice, & Register / Login / Logout.</p>
    <a class="btn" href="/download/SignSpeak-Expo.apk">Download SignSpeak-Expo.apk</a>
    <div class="sub">
      <b>If Android asks or shows an error opening:</b>
      <ol>
        <li>If an older <b>SignSpeak AI</b> app is installed, uninstall it first.</li>
        <li>Open the downloaded <b>SignSpeak-Expo.apk</b> from your notification/Files app and tap <b>Allow from this source</b>.</li>
        <li>Works on both 32-bit &amp; 64-bit Android phones.</li>
      </ol>
    </div>
  </div>
</body>
</html>"""
    )


@app.get("/{full_path:path}", include_in_schema=False)
def serve_spa(full_path: str):
    if WEB_DIST_DIR.exists():
        candidate = (WEB_DIST_DIR / full_path).resolve()
        if str(candidate).startswith(str(WEB_DIST_DIR.resolve())) and candidate.is_file():
            return FileResponse(str(candidate))
        if WEB_INDEX_HTML.exists():
            return FileResponse(str(WEB_INDEX_HTML))
    raise HTTPException(status_code=404, detail="Not Found")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
