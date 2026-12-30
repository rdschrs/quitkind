$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot

Push-Location $root
try {
  docker compose up --build -d

  Write-Host ""
  Write-Host "Puffless containerized private beta:" -ForegroundColor Cyan
  Write-Host "  API: http://127.0.0.1:8010/health"
  Write-Host "  Web: http://127.0.0.1:4174/"
  Write-Host "  Postgres: localhost:5433"
  Write-Host ""
  Write-Host "To stop it later:"
  Write-Host "  docker compose down"
} finally {
  Pop-Location
}
