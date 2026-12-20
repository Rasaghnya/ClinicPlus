#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="$ROOT_DIR/backend/.venv"
PYTHON_BIN="$VENV_DIR/bin/python"
DJANGO_PORT="${DJANGO_PORT:-8765}"

# Bootstrap virtualenv automatically if the container was reset (backend/.venv is gitignored).
if [ ! -x "$PYTHON_BIN" ] || ! "$PYTHON_BIN" -c "import django, rest_framework, corsheaders" >/dev/null 2>&1; then
  echo "Setting up Django virtual environment..."
  python3 -m venv --without-pip "$VENV_DIR"
  TMP_GET_PIP="$(mktemp /tmp/get-pip-XXXXXX.py)"
  curl -fsSL https://bootstrap.pypa.io/get-pip.py -o "$TMP_GET_PIP"
  "$PYTHON_BIN" "$TMP_GET_PIP" --quiet
  rm -f "$TMP_GET_PIP"
  "$VENV_DIR/bin/pip" install --quiet -r "$ROOT_DIR/backend/requirements.txt"
fi

DJANGO_PID=""
VITE_PID=""

cleanup() {
  for pid in "$VITE_PID" "$DJANGO_PID"; do
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

"$PYTHON_BIN" "$ROOT_DIR/backend/manage.py" migrate --noinput >/dev/null
"$PYTHON_BIN" "$ROOT_DIR/backend/manage.py" seed_services >/dev/null

echo "Starting Django API on http://127.0.0.1:${DJANGO_PORT}..."
"$PYTHON_BIN" "$ROOT_DIR/backend/manage.py" runserver "127.0.0.1:${DJANGO_PORT}" --noreload &
DJANGO_PID=$!

# Wait briefly for Django to accept connections before Vite starts serving.
for _ in $(seq 1 40); do
  if "$PYTHON_BIN" -c "import socket; s=socket.create_connection(('127.0.0.1', int('${DJANGO_PORT}')), 0.2); s.close()" 2>/dev/null; then
    break
  fi
  sleep 0.2
done

echo "Starting Vite React frontend on http://0.0.0.0:3000..."
DJANGO_PORT="$DJANGO_PORT" "$ROOT_DIR/node_modules/.bin/vite" --port=3000 --host=0.0.0.0 &
VITE_PID=$!

wait -n "$DJANGO_PID" "$VITE_PID"
