#!/usr/bin/env sh
# HUMANITY 2046 - lance l'API (8000) et le frontend (5173). Ctrl+C arrête les deux.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

(cd "$ROOT/backend" && .venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT INT TERM

echo "API   : http://127.0.0.1:8000/api/docs"
echo "Musée : http://localhost:5173"
cd "$ROOT/frontend" && npm run dev
