@echo off
cd /d "%~dp0"
echo Starting ShieldShop - Secure E-Commerce Application...
echo Once started, your browser will open http://localhost:3000
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node src/server.js
pause
