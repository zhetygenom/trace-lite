#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "[TRACE Lite] Preparing environment..."

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env"
  echo "[TRACE Lite] Created .env from .env.example (optional GEMINI_API_KEY can be added later)."
fi

if [ ! -x ".venv/bin/python" ]; then
  echo "[TRACE Lite] Creating Python virtual environment..."
  python3 -m venv .venv
  echo "[TRACE Lite] Installing backend dependencies..."
  .venv/bin/python -m pip install --upgrade pip >/dev/null 2>&1 || true
  .venv/bin/python -m pip install -r backend/requirements.txt
fi

if [ ! -f "frontend/node_modules/vite/bin/vite.js" ]; then
  echo "[TRACE Lite] Installing frontend dependencies (npm install)..."
  (cd frontend && npm install)
fi

echo "[TRACE Lite] Starting backend and frontend..."
.venv/bin/python start_trace.py
open "http://127.0.0.1:5173/" 2>/dev/null || true
