# SignSpeak AI - Restore Dell Integrated_Webcam_HD Driver (Run as Administrator)
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  Restoring PC Built-in Camera (Integrated_Webcam_HD) Driver...  " -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

$instanceId = "USB\VID_0C45&PID_6D1A\5&86c20f0&0&6"
Write-Host "`n[1/3] Removing misbound MCU-Link VCom Port driver from $instanceId ..." -ForegroundColor Yellow
pnputil /remove-device $instanceId

Write-Host "`n[2/3] Scanning for hardware changes to bind Microsoft USB Composite / Camera..." -ForegroundColor Yellow
pnputil /scan-devices
Start-Sleep -Seconds 3

$check = pnputil /enum-devices /instanceid $instanceId | Out-String
if ($check -match "oem277\.inf" -or $check -match "MCU-Link") {
    Write-Host "`n[2b] oem277.inf re-attached; uninstalling oem277.inf and re-scanning..." -ForegroundColor Yellow
    pnputil /delete-driver oem277.inf /uninstall /force
    pnputil /scan-devices
    Start-Sleep -Seconds 3
}

Write-Host "`n[3/3] Checking active Windows Camera devices..." -ForegroundColor Green
Get-PnpDevice -Class Camera -ErrorAction SilentlyContinue | Format-Table Status,Class,FriendlyName,InstanceId -AutoSize
Write-Host "`nDone! Refresh http://127.0.0.1:8000/translate and click 'Connect PC Live Camera'." -ForegroundColor Cyan
Read-Host "Press Enter to close this window"
