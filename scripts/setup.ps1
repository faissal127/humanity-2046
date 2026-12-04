# HUMANITY 2046 - installation complète (Windows PowerShell)
# Usage, depuis la racine du projet :  powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "== Backend ==" -ForegroundColor Cyan
Set-Location "$root\backend"
if (-not (Test-Path ".venv")) { python -m venv .venv }
& ".venv\Scripts\python.exe" -m pip install --upgrade pip
& ".venv\Scripts\python.exe" -m pip install -r requirements.txt
& ".venv\Scripts\python.exe" -m alembic upgrade head
& ".venv\Scripts\python.exe" -m app.database.seed

Write-Host "== Frontend ==" -ForegroundColor Cyan
Set-Location "$root\frontend"
npm install

Set-Location $root
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Fichier .env créé à partir de .env.example (pensez à définir SECRET_KEY)." -ForegroundColor Yellow
}
Write-Host ""
Write-Host "Installation terminée. Lancez :  powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1" -ForegroundColor Green
