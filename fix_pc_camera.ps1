# SignSpeak AI - Scan & Restore Dell Integrated_Webcam_HD (Run as Administrator)
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "   Scanning Hardware & Restoring PC Live Camera...               " -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

$instanceId = "USB\VID_0C45&PID_6D1A\5&86c20f0&0&6"

Write-Host "`n[1/4] Scanning Plug and Play hardware..." -ForegroundColor Yellow
pnputil /scan-devices
Start-Sleep -Seconds 2

$camFound = Get-PnpDevice -PresentOnly:$true | Where-Object { $_.InstanceId -match '0C45' -or $_.Class -eq 'Camera' }
if (-not $camFound) {
    Write-Host "`n[2/4] Re-enumerating USB Root Hub to wake Integrated_Webcam_HD..." -ForegroundColor Yellow
    pnputil /restart-device "USB\ROOT_HUB30\4&1DBB992F&0&0"
    Start-Sleep -Seconds 3
    pnputil /scan-devices
    Start-Sleep -Seconds 2
}

$check = pnputil /enum-devices /instanceid $instanceId | Out-String
if ($check -match "oem277\.inf" -or $check -match "oem276\.inf" -or $check -match "MCU-Link") {
    Write-Host "`n[3/4] Removing conflicting NXP MCU-Link driver binding..." -ForegroundColor Yellow
    pnputil /remove-device $instanceId
    if ($check -match "oem277\.inf") { pnputil /delete-driver oem277.inf /uninstall /force }
    if ($check -match "oem276\.inf") { pnputil /delete-driver oem276.inf /uninstall /force }
    pnputil /scan-devices
    Start-Sleep -Seconds 3
}

Write-Host "`n[4/4] Active Camera Devices:" -ForegroundColor Green
Get-PnpDevice -PresentOnly:$true | Where-Object { $_.Class -eq 'Camera' -or $_.InstanceId -match '0C45' } | Format-Table Status,Class,FriendlyName,InstanceId -AutoSize

Write-Host "`nIf no camera appears yet, please restart Windows once so the USB camera hardware re-initializes." -ForegroundColor Cyan
Read-Host "Press Enter to close this window"
