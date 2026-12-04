# HUMANITY 2046 - lance l'API (port 8000) et le frontend (port 5173) dans deux fenêtres
# Usage :  powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
$root = Split-Path -Parent $PSScriptRoot

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "API      : http://127.0.0.1:8000/api/docs"
Write-Host "Musée    : http://localhost:5173"
