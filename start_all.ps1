# SignSpeak AI - Windows 1-Click Launch Script (PowerShell)

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "           SignSpeak AI - Launching System Services              " -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

$ROOT_DIR = $PSScriptRoot

Write-Host "`n[1/2] Starting Python FastAPI AI Backend..." -ForegroundColor Green
$backendProcess = Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ROOT_DIR\backend'; .\venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload" -PassThru

Start-Sleep -Seconds 3

Write-Host "[2/2] Starting Web Development Server (Vite)..." -ForegroundColor Green
Set-Location "$ROOT_DIR\web"
npm run dev
