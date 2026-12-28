@echo off
cd /d "%~dp0"
set "TRACE_PY=.venv\Scripts\python.exe"
if exist ".venv\trace\Scripts\python.exe" set "TRACE_PY=.venv\trace\Scripts\python.exe"
"%TRACE_PY%" start_trace.py
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "http://127.0.0.1:5173/"
