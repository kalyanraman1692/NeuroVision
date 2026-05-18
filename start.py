#!/usr/bin/env python3
"""
start.py - Launcher for NeuroVision

This script will:
- detect and kill processes listening on common service ports (8000 backend, 3000 frontend)
- optionally (re)initialize the database via `init_db_full.py`
- start the Docker DB container (if Docker is available)
- start the FastAPI backend using the current Python interpreter
- start the Next.js frontend using `npm run dev`

Usage:
  python start.py [--reinit-db] [--no-db] [--no-backend] [--no-frontend] [--no-kill]

Note: Run this using the project's venv Python for correct environment.
"""

from __future__ import annotations

import argparse
import os
import platform
import re
import shutil
import signal
import subprocess
import sys
import time
from typing import List, Set


def find_pids_by_port(port: int) -> List[int]:
    """Return a list of PIDs listening on the given TCP port.
    Works on Windows (netstat) and Unix (lsof/ss fallback).
    """
    system = platform.system()
    pids: Set[int] = set()
    if system == "Windows":
        try:
            out = subprocess.check_output(["netstat", "-ano"], text=True, stderr=subprocess.DEVNULL)
        except Exception:
            return []
        for line in out.splitlines():
            line = line.strip()
            if not line:
                continue
            parts = re.split(r"\s+", line)
            if len(parts) < 2:
                continue
            local = parts[1]
            pid = parts[-1]
            if f":{port}" in local and pid.isdigit():
                pids.add(int(pid))
    else:
        # Try lsof first
        lsof = shutil.which("lsof")
        if lsof:
            try:
                out = subprocess.check_output([lsof, "-i", f":{port}", "-sTCP:LISTEN", "-n", "-P"], text=True, stderr=subprocess.DEVNULL)
                for line in out.splitlines()[1:]:
                    parts = re.split(r"\s+", line.strip())
                    if len(parts) >= 2 and parts[1].isdigit():
                        pids.add(int(parts[1]))
            except subprocess.CalledProcessError:
                pass
        # Fallback to ss
        if not pids:
            ss = shutil.which("ss")
            if ss:
                try:
                    out = subprocess.check_output([ss, "-ltnp"], text=True, stderr=subprocess.DEVNULL)
                    for line in out.splitlines():
                        if f":{port}" in line:
                            m = re.search(r"pid=(\d+)", line)
                            if m:
                                pids.add(int(m.group(1)))
                except subprocess.CalledProcessError:
                    pass

    return sorted(pids)


def kill_pids(pids: List[int]) -> None:
    if not pids:
        return
    system = platform.system()
    for pid in pids:
        try:
            if system == "Windows":
                subprocess.run(["taskkill", "/PID", str(pid), "/F"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                os.kill(pid, signal.SIGTERM)
                time.sleep(0.5)
                # double-check
                try:
                    os.kill(pid, 0)
                except OSError:
                    pass
                else:
                    os.kill(pid, signal.SIGKILL)
            print(f"Killed PID {pid}")
        except Exception as e:
            print(f"Failed to kill PID {pid}: {e}")


def start_database() -> None:
    if shutil.which("docker") is None:
        print("[DB] Docker not found; please ensure a Postgres instance is running.")
        return
    print("[DB] Starting database container (docker compose)...")
    # Prefer `docker compose` (modern) and fall back to `docker-compose` if unavailable
    try:
        subprocess.run(["docker", "compose", "version"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run(["docker", "compose", "up", "-d", "db"], check=True)
    except subprocess.CalledProcessError:
        try:
            subprocess.run(["docker-compose", "up", "-d", "db"], check=True)
        except subprocess.CalledProcessError as e:
            print(f"[DB] Failed to start DB container: {e}")
    print("[DB] Database container ensured.")


def run_init_db(python_exe: str) -> None:
    path = os.path.join(os.getcwd(), "init_db_full.py")
    if os.path.exists(path):
        print("[DB] Running init_db_full.py to (re)initialize database (drop & recreate tables)...")
        subprocess.run([python_exe, path], check=True)
    else:
        print("[DB] init_db_full.py not found; skipping DB reinit.")


def start_backend(python_exe: str) -> subprocess.Popen:
    print("[Backend] Verifying Python dependencies...")
    try:
        subprocess.run([python_exe, "-m", "pip", "install", "-r", "backend/requirements.txt", "--quiet"], check=True)
    except Exception as e:
        print(f"[Backend] Warning: Failed to verify pip requirements: {e}")

    print("[Backend] Starting FastAPI backend with uvicorn...")
    cmd = [python_exe, "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
    logs_dir = os.path.join(os.getcwd(), "logs")
    os.makedirs(logs_dir, exist_ok=True)
    # On Windows open a new console window; on Unix run in a new session and log output
    if platform.system() == "Windows":
        p = subprocess.Popen(cmd, cwd=os.getcwd(), creationflags=subprocess.CREATE_NEW_CONSOLE)
    else:
        logf = open(os.path.join(logs_dir, "backend.log"), "a", encoding="utf-8")
        p = subprocess.Popen(cmd, cwd=os.getcwd(), stdout=logf, stderr=subprocess.STDOUT, start_new_session=True)
    print(f"[Backend] PID {p.pid}")
    return p


def start_frontend() -> subprocess.Popen | None:
    print("[Frontend] Starting Next.js frontend (npm run dev)...")
    cwd = os.path.join(os.getcwd(), "frontend")
    if not os.path.exists(cwd):
        print("[Frontend] frontend folder not found; skipping.")
        return None
        
    print("[Frontend] Verifying Node dependencies (npm install)...")
    try:
        subprocess.run(["npm", "install", "--no-audit", "--no-fund", "--silent"], cwd=cwd, shell=(platform.system() == "Windows"))
    except Exception as e:
        print(f"[Frontend] Warning: Failed to verify npm requirements: {e}")
    
    logs_dir = os.path.join(os.getcwd(), "logs")
    os.makedirs(logs_dir, exist_ok=True)
    logf = open(os.path.join(logs_dir, "frontend.log"), "a", encoding="utf-8")
    
    if platform.system() == "Windows":
        # On Windows, use shell=True to resolve npm and spawn separate console
        cmd = "npm run dev"
        p = subprocess.Popen(cmd, cwd=cwd, shell=True, stdout=logf, stderr=subprocess.STDOUT)
    else:
        cmd = ["npm", "run", "dev"]
        p = subprocess.Popen(cmd, cwd=cwd, stdout=logf, stderr=subprocess.STDOUT, start_new_session=True)
    print(f"[Frontend] PID {p.pid}")
    return p


def parse_args():
    parser = argparse.ArgumentParser(description="Launcher for NeuroVision services")
    parser.add_argument("--reinit-db", action="store_true", help="Run init_db_full.py to drop & recreate DB tables")
    parser.add_argument("--no-db", action="store_true", help="Do not attempt to start Docker DB container")
    parser.add_argument("--no-backend", action="store_true", help="Do not start backend")
    parser.add_argument("--no-frontend", action="store_true", help="Do not start frontend")
    parser.add_argument("--no-kill", action="store_true", help="Do not kill existing processes on ports 8000/3000")
    return parser.parse_args()


def main():
    args = parse_args()
    python_exe = sys.executable

    if not args.no_kill:
        # Kill services listening on commonly used ports
        for port in (8000, 3000):
            pids = find_pids_by_port(port)
            if pids:
                print(f"[Kill] Found PIDs listening on port {port}: {pids}")
                kill_pids(pids)
            else:
                print(f"[Kill] No process found listening on port {port}")

    # Start DB container unless disabled
    if not args.no_db:
        start_database()

    # Optionally reinitialize DB schema
    if args.reinit_db:
        try:
            run_init_db(python_exe)
        except subprocess.CalledProcessError as e:
            print(f"[DB] init_db_full.py failed: {e}")

    backend_proc = None
    frontend_proc = None

    try:
        if not args.no_backend:
            backend_proc = start_backend(python_exe)
            # small delay so backend can bind to port
            time.sleep(1)
        if not args.no_frontend:
            frontend_proc = start_frontend()

        print("\nAll requested services launched.")
        if backend_proc:
            print(f"Backend PID: {backend_proc.pid}")
        if frontend_proc:
            print(f"Frontend PID: {frontend_proc.pid}")

        print("\nVisit the frontend at: http://localhost:3000")
        print("Open API docs at: http://localhost:8000/docs")

    except KeyboardInterrupt:
        print("Interrupted — shutting down spawned processes...")
    finally:
        # Do not auto-kill spawned processes here; keep them running.
        pass


if __name__ == "__main__":
    main()
