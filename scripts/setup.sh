#!/usr/bin/env sh
# HUMANITY 2046 - installation complète (macOS / Linux)
# Usage, depuis la racine du projet :  sh scripts/setup.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "== Backend =="
cd "$ROOT/backend"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m alembic upgrade head
.venv/bin/python -m app.database.seed

echo "== Frontend =="
cd "$ROOT/frontend"
npm install

cd "$ROOT"
if [ ! -f .env ]; then
  cp .env.example .env
  echo "Fichier .env créé à partir de .env.example (pensez à définir SECRET_KEY)."
fi
echo "Installation terminée. Lancez : sh scripts/start-dev.sh"
