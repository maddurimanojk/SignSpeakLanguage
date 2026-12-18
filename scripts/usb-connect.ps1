param(
  [switch]$InstallApk
)

$ErrorActionPreference = "Stop"

$AdbCandidates = @(
  "C:\AndroidSdk\platform-tools\adb.exe",
  "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
)
$Adb = $AdbCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $Adb) {
  Write-Host "[USB-C] adb.exe not found in C:\AndroidSdk or %LOCALAPPDATA%\Android\Sdk" -ForegroundColor Red
  exit 1
}

Write-Host "[USB-C] Using ADB: $Adb" -ForegroundColor Cyan
$DevicesRaw = & $Adb devices
$OnlineDevices = $DevicesRaw | Where-Object { $_ -match "\tdevice$" }

if (-not $OnlineDevices) {
  Write-Host "[USB-C] No authorized Android phone detected over USB-C yet." -ForegroundColor Yellow
  Write-Host "  1. Plug your Android phone into your PC using the USB-C cable (set USB mode to File Transfer)."
  Write-Host "  2. On phone: Settings -> Developer options -> turn ON 'USB debugging'."
  Write-Host "  3. Tap 'Allow USB debugging' on the phone prompt, then run: npm run usb:connect"
  exit 0
}

Write-Host "[USB-C] Connected Android device detected:" -ForegroundColor Green
$OnlineDevices | ForEach-Object { Write-Host "  $_" }

& $Adb reverse tcp:8000 tcp:8000
& $Adb reverse tcp:8081 tcp:8081
Write-Host "[USB-C] Bridged ports 8000 (Localhost API/Web) & 8081 (Expo Go) over USB-C!" -ForegroundColor Green

if ($InstallApk) {
  $Root = Split-Path -Parent $PSScriptRoot
  $ApkPaths = @(
    (Join-Path $Root "mobile\android\app\build\outputs\apk\release\app-release.apk"),
    (Join-Path $Root "backend\downloads\SignSpeak-Expo.apk")
  )
  $Apk = $ApkPaths | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($Apk) {
    Write-Host "[USB-C] Installing APK over USB-C: $Apk" -ForegroundColor Cyan
    & $Adb install -r $Apk
  } else {
    Write-Host "[USB-C] No built APK found to install." -ForegroundColor Yellow
  }
}
