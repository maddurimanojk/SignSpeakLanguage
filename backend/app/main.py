import os
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.utils.config import settings
from app.routes import health, prediction, feedback, session, camera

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


APK_DOWNLOAD_FILE = Path(__file__).resolve().parents[1] / "downloads" / "SignSpeak-AI.apk"


@app.get("/download/SignSpeak-AI.apk", include_in_schema=False)
def download_android_apk():
    if APK_DOWNLOAD_FILE.exists():
        return FileResponse(
            str(APK_DOWNLOAD_FILE),
            media_type="application/vnd.android.package-archive",
            filename="SignSpeak-AI.apk",
        )
    raise HTTPException(status_code=404, detail="APK not built yet")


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
