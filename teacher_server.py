#!/usr/bin/env python3
"""Varsna Classroom Teacher & Graphing Server (zero dependencies).

Start with:
    python3 teacher_server.py
Then open http://localhost:8765/teacher in your browser.
"""

from __future__ import annotations

import hashlib
import os
import json
import mimetypes
import random
import secrets
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict
from urllib.parse import parse_qs, urlparse

ROOT_DIR = Path(__file__).resolve().parent
HOST = "0.0.0.0"
PORT = int(os.environ.get("PORT") or "8787")

SESSIONS_FILE = Path(os.environ.get("SESSIONS_FILE", "/tmp/varsna_sessions.json"))
LOCK = threading.Lock()
SESSIONS: Dict[str, Dict[str, Any]] = {}
SESSION_TTL_SECONDS = 12 * 3600  # 12 hours
MAX_UNLOCK_ATTEMPTS = 8
UNLOCK_LOCKOUT_SECONDS = 30


def _load_sessions() -> None:
    try:
        if SESSIONS_FILE.is_file():
            raw = json.loads(SESSIONS_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                SESSIONS.update(raw)
    except Exception:
        pass


def _save_sessions() -> None:
    try:
        tmp = SESSIONS_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(SESSIONS), encoding="utf-8")
        tmp.replace(SESSIONS_FILE)
    except Exception:
        pass


def _cleanup_expired_sessions(now: float) -> None:
    expired = [code for code, s in SESSIONS.items() if now - s.get("createdAt", now) > SESSION_TTL_SECONDS]
    for code in expired:
        SESSIONS.pop(code, None)
    if expired:
        _save_sessions()


def _gen_join_code() -> str:
    return f"{random.randint(100, 999)}-{random.randint(100, 999)}"


def _gen_unlock_code() -> str:
    # 6-digit unlock code for safer internet-facing sessions.
    return f"{secrets.randbelow(900000) + 100000}"


def _compute_offline_tag(flags_char: str, salt: str, unlock_code: str, length: int = 16) -> str:
    """Matches OfflineExam.computeTag in offline_exam.js so students can unlock offline if Wi-Fi drops."""
    h = f"VARSNA-EXAM-V1|{flags_char.upper()}|{salt.upper()}|{str(unlock_code or '').strip().upper()}"
    for _ in range(500):
        h = hashlib.sha256(h.encode("utf-8")).hexdigest()
    return h[:length].upper()


def _local_ip() -> str:
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("192.0.2.1", 80))
        ip = sock.getsockname()[0]
        sock.close()
        return ip
    except OSError:
        return "127.0.0.1"


def _normalize_join_code(code: str) -> str:
    digits = "".join(ch for ch in str(code or "") if ch.isdigit())
    if len(digits) == 6:
        return f"{digits[:3]}-{digits[3:]}"
    return str(code or "").strip()


def _compute_student_status(st: Dict[str, Any], now: float) -> str:
    if st.get("exited"):
        return "Unlocked"
    age = now - st.get("lastSeen", 0)
    if age > 12:
        return "Disconnected"
    if not st.get("focused", True):
        return "Focus Lost"
    if age > 6:
        return "Idle"
    return "Active"


class TeacherHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        return

    def _send_cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, code: int, payload: Dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._send_cors()
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> Dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(min(length, 1024 * 64))
        return json.loads(raw.decode("utf-8"))

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors()
        self.end_headers()

    def do_HEAD(self) -> None:
        path = urlparse(self.path).path
        if path in ("/health", "/", "/calc", "/student", "/teacher"):
            self.send_response(200)
            self.send_header("Content-Type", "application/json" if path == "/health" else "text/html; charset=utf-8")
            self._send_cors()
            self.end_headers()
            return
        self.send_response(404)
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/health":
            self._send_json(200, {"ok": True, "sessions": len(SESSIONS)})
            return

        if path == "/api/session/status":
            qs = parse_qs(parsed.query)
            join_code = _normalize_join_code((qs.get("joinCode") or [""])[0])
            token = (qs.get("token") or [""])[0].strip()
            with LOCK:
                sess = SESSIONS.get(join_code)
                if not sess or sess["teacherToken"] != token:
                    self._send_json(403, {"error": "Invalid session or teacher token."})
                    return
                now = time.time()
                students = []
                for sid, st in sess["students"].items():
                    students.append({
                        "studentId": sid,
                        "name": st["name"],
                        "status": _compute_student_status(st, now),
                        "elapsedSec": int(now - st["joinedAt"]),
                        "exprCount": st.get("exprCount", 0),
                        "focusLost": st.get("focusLost", 0),
                        "lastEvent": st.get("lastEvent", "Joined"),
                        "lastSeenAgo": int(max(0, now - st.get("lastSeen", now))),
                    })
                students.sort(key=lambda s: s["name"].lower())
                self._send_json(200, {
                    "joinCode": join_code,
                    "unlockCode": sess["unlockCode"],
                    "restrictions": sess["restrictions"],
                    "students": students,
                })
            return

        # Single unified entry homepage at /, direct routes for /student, /calc, /teacher
        file_map = {
            "/": "portal.html",
            "/calc": "index.html",
            "/student": "index.html",
            "/teacher": "teacher.html",
        }
        rel = file_map.get(path, path.lstrip("/"))
        target = (ROOT_DIR / rel).resolve()
        if not str(target).startswith(str(ROOT_DIR)) or not target.is_file():
            self.send_response(404)
            self.end_headers()
            return
        ctype, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        # Always send Cache-Control: no-cache for HTML/JS/CSS so updates appear immediately.
        self.send_response(200)
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        if target.suffix in (".html", ".js", ".css") or target.name == "sw.js":
            self.send_header("Cache-Control", "no-cache, must-revalidate")
        self._send_cors()
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        try:
            body = self._read_json()
        except (ValueError, UnicodeDecodeError):
            self._send_json(400, {"error": "Invalid JSON body."})
            return

        with LOCK:
            _cleanup_expired_sessions(time.time())
            if path == "/api/session/create":
                join_code = _gen_join_code()
                while join_code in SESSIONS:
                    join_code = _gen_join_code()
                custom_unlock = str(body.get("unlockCode") or "").strip()
                unlock_code = custom_unlock if len(custom_unlock) >= 4 else _gen_unlock_code()
                token = secrets.token_hex(16)
                restrictions = {
                    "regression": bool((body.get("restrictions") or {}).get("regression")),
                    "calculus": bool((body.get("restrictions") or {}).get("calculus")),
                    "dist": bool((body.get("restrictions") or {}).get("dist")),
                }
                SESSIONS[join_code] = {
                    "teacherToken": token,
                    "unlockCode": unlock_code,
                    "restrictions": restrictions,
                    "students": {},
                    "createdAt": time.time(),
                }
                _save_sessions()
                self._send_json(200, {
                    "joinCode": join_code,
                    "unlockCode": unlock_code,
                    "teacherToken": token,
                    "restrictions": restrictions,
                })
                return

            if path == "/api/session/unlock-student":
                join_code = _normalize_join_code(body.get("joinCode") or "")
                token = str(body.get("token") or "").strip()
                sid = str(body.get("studentId") or "").strip()
                sess = SESSIONS.get(join_code)
                if not sess or sess["teacherToken"] != token:
                    self._send_json(403, {"error": "Unauthorized."})
                    return
                if sid == "ALL":
                    for st in sess["students"].values():
                        st["forceUnlock"] = True
                elif sid in sess["students"]:
                    sess["students"][sid]["forceUnlock"] = True
                _save_sessions()
                self._send_json(200, {"ok": True})
                return

            if path == "/api/session/message":
                join_code = _normalize_join_code(body.get("joinCode") or "")
                token = str(body.get("token") or "").strip()
                sid = str(body.get("studentId") or "").strip()
                msg = str(body.get("message") or "").strip()[:240]
                sess = SESSIONS.get(join_code)
                if not sess or sess["teacherToken"] != token:
                    self._send_json(403, {"error": "Unauthorized."})
                    return
                if sid == "ALL":
                    for st in sess["students"].values():
                        st["pendingMessage"] = msg
                elif sid in sess["students"]:
                    sess["students"][sid]["pendingMessage"] = msg
                _save_sessions()
                self._send_json(200, {"ok": True})
                return

            if path == "/api/join":
                join_code = _normalize_join_code(body.get("joinCode") or "")
                name = str(body.get("name") or "Student").strip()[:60]
                sess = SESSIONS.get(join_code)
                if not sess:
                    self._send_json(404, {"error": "Session join code not found."})
                    return
                sid = secrets.token_hex(8)
                now = time.time()
                sess["students"][sid] = {
                    "name": name,
                    "joinedAt": now,
                    "lastSeen": now,
                    "focused": True,
                    "focusLost": 0,
                    "exprCount": 0,
                    "lastEvent": "Joined",
                    "exited": False,
                    "forceUnlock": False,
                    "pendingMessage": None,
                }
                _save_sessions()
                self._send_json(200, {
                    "studentId": sid,
                    "restrictions": sess["restrictions"],
                    "unlockSalt": join_code,
                    "unlockTag": _compute_offline_tag("0", join_code, sess["unlockCode"], 16),
                })
                return

            if path == "/api/heartbeat":
                join_code = _normalize_join_code(body.get("joinCode") or "")
                sid = str(body.get("studentId") or "").strip()
                sess = SESSIONS.get(join_code)
                if not sess or sid not in sess["students"]:
                    self._send_json(404, {"error": "Unknown student session."})
                    return
                st = sess["students"][sid]
                st["lastSeen"] = time.time()
                st["focused"] = bool(body.get("focused", True))
                st["focusLost"] = int(body.get("focusLost", st["focusLost"]))
                st["exprCount"] = int(body.get("exprCount", st["exprCount"]))
                if body.get("event"):
                    st["lastEvent"] = str(body["event"])[:40]
                msg = st.get("pendingMessage")
                st["pendingMessage"] = None
                unlock = bool(st.get("forceUnlock"))
                _save_sessions()
                self._send_json(200, {"ok": True, "unlock": unlock, "message": msg})
                return

            if path == "/api/verify-unlock":
                join_code = _normalize_join_code(body.get("joinCode") or "")
                sid = str(body.get("studentId") or "").strip()
                code = str(body.get("unlockCode") or "").strip()
                sess = SESSIONS.get(join_code)
                if not sess:
                    self._send_json(404, {"error": "Session not found."})
                    return
                now = time.time()
                st = sess["students"].get(sid)
                if st:
                    lock_until = st.get("unlockLockedUntil", 0)
                    if now < lock_until:
                        wait = int(lock_until - now) + 1
                        self._send_json(429, {"ok": False, "error": f"Too many attempts. Try again in {wait}s."})
                        return
                if secrets.compare_digest(code, sess["unlockCode"]):
                    if st:
                        st["exited"] = True
                        st["lastEvent"] = "Unlocked (code)"
                        st["failedUnlocks"] = 0
                        _save_sessions()
                    self._send_json(200, {"ok": True})
                else:
                    if st:
                        fails = st.get("failedUnlocks", 0) + 1
                        st["failedUnlocks"] = fails
                        if fails >= MAX_UNLOCK_ATTEMPTS:
                            st["unlockLockedUntil"] = now + UNLOCK_LOCKOUT_SECONDS
                            st["failedUnlocks"] = 0
                            self._send_json(429, {"ok": False, "error": f"Too many attempts. Locked for {UNLOCK_LOCKOUT_SECONDS}s."})
                            return
                    self._send_json(200, {"ok": False, "error": "Incorrect teacher unlock code."})
                return

            if path == "/api/student/exit":
                join_code = _normalize_join_code(body.get("joinCode") or "")
                sid = str(body.get("studentId") or "").strip()
                sess = SESSIONS.get(join_code)
                if sess and sid in sess["students"]:
                    sess["students"][sid]["exited"] = True
                    sess["students"][sid]["lastEvent"] = "Unlocked"
                    _save_sessions()
                self._send_json(200, {"ok": True})
                return

        self._send_json(404, {"error": "Not found."})


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main() -> None:
    _load_sessions()
    ip = _local_ip()
    server = ReusableThreadingHTTPServer((HOST, PORT), TeacherHandler)
    print("=" * 56)
    print("  Varsna Unified Server")
    print(f"  Homepage:          http://localhost:{PORT}/")
    print(f"  Teacher Dashboard: http://localhost:{PORT}/teacher")
    print(f"  Student Calc:      http://localhost:{PORT}/student")
    print(f"  LAN URL:           http://{ip}:{PORT}")
    print("=" * 56)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down teacher server.")
        server.server_close()


if __name__ == "__main__":
    main()
