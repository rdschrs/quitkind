$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $root "backend"
$webDir = Join-Path $root "web"

$backendOut = Join-Path $backendDir "uvicorn.out.log"
$backendErr = Join-Path $backendDir "uvicorn.err.log"
$webOut = Join-Path $webDir "vite.out.log"
$webErr = Join-Path $webDir "vite.err.log"

function Test-PortListening {
  param([int]$Port)

  $match = netstat -ano | Select-String ":$Port\s+.*LISTENING"
  return $null -ne $match
}

if (-not (Test-PortListening -Port 8000)) {
  Start-Process -FilePath powershell `
    -ArgumentList "-ExecutionPolicy", "Bypass", "-Command", "alembic upgrade head; python -m uvicorn app.main:app --host 127.0.0.1 --port 8000" `
    -WorkingDirectory $backendDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $backendOut `
    -RedirectStandardError $backendErr | Out-Null
}

if (-not (Test-PortListening -Port 4173)) {
  Start-Process -FilePath npm.cmd `
    -ArgumentList "run", "dev", "--", "--host", "127.0.0.1", "--port", "4173" `
    -WorkingDirectory $webDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $webOut `
    -RedirectStandardError $webErr | Out-Null
}

Start-Sleep -Seconds 4

Write-Host ""
Write-Host "Puffless private beta services:" -ForegroundColor Cyan
Write-Host "  API: http://127.0.0.1:8000/health"
Write-Host "  Web: http://127.0.0.1:4173/"
Write-Host ""
Write-Host "Logs:"
Write-Host "  Backend stdout: $backendOut"
Write-Host "  Backend stderr: $backendErr"
Write-Host "  Web stdout: $webOut"
Write-Host "  Web stderr: $webErr"
