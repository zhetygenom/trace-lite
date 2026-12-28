"""Start missing TRACE services and verify both through the same browser URL."""
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
URL = f"http://{HOST}:5173"
LOGS = ROOT / ".venv"


def start(port, name, args, directory):
    with socket.socket() as sock:
        sock.settimeout(.5)
        if sock.connect_ex((HOST, port)) == 0:
            print(f"Port {port} already in use, checking service.")
            return
    LOGS.mkdir(exist_ok=True)
    with (LOGS / f"{name}-{port}.log").open("ab") as log:
        process = subprocess.Popen(
            args, cwd=directory, stdin=subprocess.DEVNULL, stdout=log,
            stderr=subprocess.STDOUT, start_new_session=os.name != "nt",
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )
    print(f"Started {name} (PID {process.pid}).")


def main():
    os.environ["PATH"] = str(Path(sys.executable).parent) + os.pathsep + os.environ["PATH"]
    node = shutil.which("node")
    vite = ROOT / "frontend/node_modules/vite/bin/vite.js"
    if not node or not vite.is_file():
        sys.exit("Install Node.js and frontend dependencies first. See README.md.")
    start(8000, "api", [sys.executable, "-m", "uvicorn", "backend.main:app",
                        "--host", HOST, "--port", "8000"], ROOT)
    start(5173, "web", [node, str(vite), "--host", HOST, "--port", "5173",
                        "--strictPort"], ROOT / "frontend")
    deadline = time.monotonic() + 35
    with httpx.Client(base_url=URL, timeout=3, trust_env=False) as client:
        while time.monotonic() < deadline:
            time.sleep(.7)
            try:
                if "TRACE Lite" in client.get("/").text and client.get("/api/health").json() == {"status": "ok"}:
                    print(f"TRACE Lite is ready at {URL}/")
                    return
            except (httpx.HTTPError, ValueError):
                continue
    sys.exit("Check ports 5173 and 8000 and .venv/*.log. No existing server was stopped.")


if __name__ == "__main__":
    main()
