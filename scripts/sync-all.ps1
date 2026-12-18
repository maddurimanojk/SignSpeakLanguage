param(
  [switch]$Watch,
  [string]$CommitMessage = "chore: auto-sync localhost changes to Vercel & Mobile"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

function Publish-LocalChanges {
  Write-Host "`n[Sync-All] Building web bundle..." -ForegroundColor Cyan
  Push-Location (Join-Path $Root "web")
  npx tsc --noEmit
  npm run build
  Pop-Location

  $Status = git status --porcelain
  if ($Status) {
    Write-Host "[Sync-All] Committing & pushing localhost updates to GitHub (triggers Vercel auto-deploy)..." -ForegroundColor Cyan
    git add -A
    git commit -m $CommitMessage
    git push origin main
  } else {
    Write-Host "[Sync-All] Working tree clean; syncing live manifest..." -ForegroundColor Gray
  }

  $Body = @{
    syncSource = "localhost"
    message = "Developer synced localhost updates to Vercel & Mobile"
    updatedBy = "developer"
  } | ConvertTo-Json

  try {
    Invoke-RestMethod -Uri "https://sign-speak-language.vercel.app/api/manifest" -Method Post -ContentType "application/json" -Body $Body -TimeoutSec 6 | Out-Null
    Write-Host "[Sync-All] Updated Vercel live manifest." -ForegroundColor Green
  } catch {
    Write-Host "[Sync-All] Could not reach Vercel manifest endpoint (offline?)." -ForegroundColor Yellow
  }

  try {
    Invoke-RestMethod -Uri "http://127.0.0.1:8000/manifest" -Method Post -ContentType "application/json" -Body $Body -TimeoutSec 2 | Out-Null
  } catch {}

  & powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "usb-connect.ps1")
}

Publish-LocalChanges

if ($Watch) {
  Write-Host "`n[Sync-All] Watching localhost folders (web/src, api, backend/app, mobile/src, mobile/app) for auto-sync..." -ForegroundColor Cyan
  $WatchDirs = @("web\src", "api", "backend\app", "mobile\src", "mobile\app")
  $Watchers = @()
  $script:LastChange = [DateTime]::MinValue

  foreach ($Rel in $WatchDirs) {
    $Full = Join-Path $Root $Rel
    if (Test-Path $Full) {
      $Fsw = New-Object System.IO.FileSystemWatcher
      $Fsw.Path = $Full
      $Fsw.IncludeSubdirectories = $true
      $Fsw.EnableRaisingEvents = $true
      Register-ObjectEvent $Fsw Changed -Action { $script:LastChange = [DateTime]::UtcNow } | Out-Null
      Register-ObjectEvent $Fsw Created -Action { $script:LastChange = [DateTime]::UtcNow } | Out-Null
      $Watchers += $Fsw
    }
  }

  $LastPublished = [DateTime]::UtcNow
  while ($true) {
    Start-Sleep -Seconds 3
    if ($script:LastChange -gt $LastPublished -and (([DateTime]::UtcNow - $script:LastChange).TotalSeconds -ge 4)) {
      $LastPublished = [DateTime]::UtcNow
      Publish-LocalChanges
    }
  }
}
