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
node src/server.js --open
if errorlevel 1 (
  echo.
  echo [ERROR] Server stopped unexpectedly. See message above.
)
pause
