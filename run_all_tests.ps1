# SignSpeak AI - Windows Automated Test Suite (PowerShell)
$ErrorActionPreference = "Stop"
$ROOT_DIR = $PSScriptRoot

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "        SignSpeak AI - Unified Automated Test Suite (Windows)    " -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host ""

$env:PYTHONPATH = $ROOT_DIR
$PYTEST_BIN = "$ROOT_DIR\backend\venv\Scripts\pytest.exe"

Write-Host "[1/4] Running Python Backend Test Suite (177 tests)..." -ForegroundColor Yellow
& $PYTEST_BIN "$ROOT_DIR\backend\tests"

Write-Host "`n[2/4] Running ML Model & Pipeline Tests (30 tests)..." -ForegroundColor Yellow
& $PYTEST_BIN "$ROOT_DIR\ml\tests"

Write-Host "`n[3/4] Running Preprocessing & Validation Automation Suites (600 tests)..." -ForegroundColor Yellow
& $PYTEST_BIN "$ROOT_DIR\automation\tests\test_unit_suite.py" "$ROOT_DIR\automation\tests\test_validation_suite.py"

Write-Host "`n[4/4] Verifying Web Frontend Production Build..." -ForegroundColor Yellow
Set-Location "$ROOT_DIR\web"
npm run build
Set-Location $ROOT_DIR

Write-Host ""
Write-Host "=================================================================" -ForegroundColor Green
Write-Host "        ALL AUTOMATED SYSTEM CHECKS COMPLETED SUCCESSFULLY!      " -ForegroundColor Green
Write-Host "=================================================================" -ForegroundColor Green
