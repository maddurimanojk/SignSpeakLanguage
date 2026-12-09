@echo off
cd /d "%~dp0"
echo ============================================================
echo   ShieldShop - Secure E-Commerce Application
echo ============================================================
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found in PATH. Please install Node.js LTS.
  pause
  exit /b 1
)
echo Starting server on http://localhost:3000 ...
start "" powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 30; $i++) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:3000'; break } } catch {}; Start-Sleep -Milliseconds 500 }"
node src/server.js
if errorlevel 1 (
  echo.
  echo [ERROR] Server stopped unexpectedly. Check if port 3000 is already in use.
)
pause
