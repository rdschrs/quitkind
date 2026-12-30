$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$mobileDir = Resolve-Path (Join-Path $scriptDir "..")
$projectDir = Resolve-Path (Join-Path $mobileDir "..")
$backendDir = Join-Path $projectDir "backend"
$outputDir = Join-Path $projectDir "output"
$backendLog = Join-Path $outputDir "phone-backend.log"
$backendErrorLog = Join-Path $outputDir "phone-backend.err.log"

function Get-PhoneDevIp {
  $adapters = @{}
  Get-NetAdapter | ForEach-Object { $adapters[$_.InterfaceIndex] = $_ }

  $addresses = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
      $_.IPAddress -notlike "127.*" -and
      $_.IPAddress -notlike "169.254.*" -and
      $adapters.ContainsKey($_.InterfaceIndex) -and
      $adapters[$_.InterfaceIndex].Status -eq "Up"
    } |
    Sort-Object @{ Expression = {
      if ($_.InterfaceAlias -match "Wi-Fi|Wireless|Ethernet") { 0 } else { 1 }
    } }, InterfaceMetric

  if (-not $addresses) {
    throw "No active LAN/Wi-Fi IPv4 address found. Connect your computer to the same network as your iPhone."
  }

  return $addresses[0].IPAddress
}

New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

$lanIp = Get-PhoneDevIp
$apiUrl = "http://$lanIp`:8000"
$env:EXPO_PUBLIC_API_URL = $apiUrl

Write-Host ""
Write-Host "Puffless phone dev" -ForegroundColor Cyan
Write-Host "API URL for Expo bundle: $apiUrl"
Write-Host "Backend logs: $backendLog"
Write-Host ""

$backendRunning = Test-NetConnection -ComputerName 127.0.0.1 -Port 8000 -InformationLevel Quiet
if (-not $backendRunning) {
  Write-Host "Starting FastAPI backend on 0.0.0.0:8000..."
  Start-Process `
    -FilePath "python" `
    -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000") `
    -WorkingDirectory $backendDir `
    -RedirectStandardOutput $backendLog `
    -RedirectStandardError $backendErrorLog `
    -WindowStyle Hidden
  Start-Sleep -Seconds 3
} else {
  Write-Host "Backend already appears to be running on port 8000."
}

try {
  Invoke-WebRequest -Uri "http://127.0.0.1:8000/health" -UseBasicParsing -TimeoutSec 5 | Out-Null
  Write-Host "Backend health check passed." -ForegroundColor Green
} catch {
  Write-Warning "Backend health check failed. Check $backendErrorLog, then rerun npm run phone."
}

Write-Host ""
Write-Host "If Windows Firewall asks, allow Python on private networks."
Write-Host "Scan the Expo QR code with Expo Go. Keep this terminal open."
Write-Host ""

npx expo start --tunnel --clear
