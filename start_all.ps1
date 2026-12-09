# SignSpeak AI - Windows Unified Single-Link Launcher (PowerShell)

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "     SignSpeak AI - Unified Localhost Server (Port 8000)         " -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

$ROOT_DIR = $PSScriptRoot

Write-Host "`n[1/2] Building Web Frontend Bundle..." -ForegroundColor Green
Set-Location "$ROOT_DIR\web"
if (-not (Test-Path "node_modules")) {
    npm install
}
npm run build

Write-Host "`n[2/2] Starting Unified FastAPI + Web Server at http://127.0.0.1:8000 ..." -ForegroundColor Green
Set-Location "$ROOT_DIR\backend"
.\venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
