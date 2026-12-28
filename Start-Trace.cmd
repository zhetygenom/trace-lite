@echo off
setlocal
cd /d "%~dp0"
echo [TRACE Lite] Preparing environment...

if not exist ".env" (
  if exist ".env.example" (
    copy /y ".env.example" ".env" >nul
    echo [TRACE Lite] Created .env from .env.example (AI works with local templates or optional GEMINI_API_KEY).
  )
)

set "TRACE_PY=.venv\Scripts\python.exe"
if exist ".venv\trace\Scripts\python.exe" set "TRACE_PY=.venv\trace\Scripts\python.exe"

if not exist "%TRACE_PY%" (
  echo [TRACE Lite] Creating Python virtual environment...
  python -m venv .venv
  if errorlevel 1 (
    echo [ERROR] Python 3.9+ is required. Install Python and try again.
    pause
    exit /b 1
  )
  set "TRACE_PY=.venv\Scripts\python.exe"
  echo [TRACE Lite] Installing backend dependencies...
  "%TRACE_PY%" -m pip install --upgrade pip >nul 2>&1
  "%TRACE_PY%" -m pip install -r backend\requirements.txt
  if errorlevel 1 (
    echo [ERROR] Failed to install Python dependencies.
    pause
    exit /b 1
  )
)

if not exist "frontend\node_modules\vite\bin\vite.js" (
  echo [TRACE Lite] Installing frontend dependencies (npm install)...
  pushd frontend
  call npm install
  if errorlevel 1 (
    popd
    echo [ERROR] Node.js / npm is required. Install Node.js 18+ and try again.
    pause
    exit /b 1
  )
  popd
)

echo [TRACE Lite] Starting backend and frontend...
"%TRACE_PY%" start_trace.py
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "http://127.0.0.1:5173/"
