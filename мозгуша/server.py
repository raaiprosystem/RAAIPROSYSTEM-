"""Serve Thonny's Pylint checks and store diagnostics for invited users."""

import argparse
import hashlib
import json
import os
import re
import secrets
import sqlite3
import subprocess
import sys
import tempfile
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import BoundedSemaphore
from urllib.parse import parse_qs, urlsplit

from pylint.lint import PyLinter

# Original beginner-facing messages from Thonny at 840befa.
from thonny_messages import checks_by_id

ORIGIN = "https://raaiprosystem.github.io"
MAX_BODY = 128 * 1024
MAX_RUNS = 2
HISTORY_LIMIT = 40
WORKERS = BoundedSemaphore(MAX_RUNS)
THONNY_CHECKS = {
    entry["msg_sym"] for entry in checks_by_id.values()
    if entry["usage"] == "warning"
} - {"bad-python3-import"} | {"syntax-error"}


def supported_checks():
    linter = PyLinter()
    linter.load_default_plugins()
    return sorted(THONNY_CHECKS & {item.symbol for item in linter.msgs_store.messages})


def token_digest(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def init_database(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, label TEXT NOT NULL, token TEXT NOT NULL UNIQUE
        )""")
        db.execute("""CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
            created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, result TEXT NOT NULL
        )""")
        db.execute("CREATE INDEX IF NOT EXISTS history_user ON history (user_id, id)")
        db.execute("""CREATE TABLE IF NOT EXISTS projects (
            user_id INTEGER NOT NULL REFERENCES users(id), id TEXT NOT NULL,
            revision TEXT NOT NULL, payload BLOB NOT NULL, PRIMARY KEY(user_id, id)
        )""")


def analyze(source, checks):
    with tempfile.TemporaryDirectory(prefix="mozgusha-") as workdir:
        config = Path(workdir) / "pylintrc"
        config.touch()
        run = subprocess.run(
            [
                sys.executable, "-I", "-m", "pylint", "--rcfile=" + str(config),
                "--persistent=n", "--jobs=1", "--score=n", "--reports=n",
                "--disable=all", "--enable=" + ",".join(checks),
                "--output-format=json", "--from-stdin", "lesson.py",
            ],
            input=source, cwd=workdir, env={"PATH": os.defpath, "HOME": workdir},
            capture_output=True, encoding="utf-8", timeout=12, check=False,
        )
    if run.returncode < 0 or run.returncode & 32:
        raise RuntimeError("Pylint failed")
    messages = json.loads(run.stdout)
    diagnostics = []
    for message in messages[:100]:
        code = message["message-id"]
        entry = checks_by_id.get(code, {})
        diagnostics.append({
            "code": code,
            "line": message["line"],
            "column": message["column"],
            "message": message["message"],
            "explanation": entry.get("tho_xpln") or entry.get("msg_xpln") or "",
        })
    return diagnostics


class Handler(BaseHTTPRequestHandler):
    def log_message(self, _format, *_args):
        return

    def reply(self, status, payload=None):
        data = b"" if payload is None else json.dumps(
            payload, ensure_ascii=False
        ).encode("utf-8")
        self.send_response(status)
        if self.headers.get("Origin") == ORIGIN:
            self.send_header("Access-Control-Allow-Origin", ORIGIN)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if data:
            self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(204 if self.headers.get("Origin") == ORIGIN else 403)

    def user_id(self, db):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer ") or len(auth) > 160:
            return None
        row = db.execute(
            "SELECT id FROM users WHERE token = ?", (token_digest(auth[7:]),)
        ).fetchone()
        return row[0] if row else None

    def projects(self, request, write=False):
        project_id = parse_qs(request.query).get("id", [""])[0]
        if project_id and (len(project_id) > 160 or not all(
            char.isascii() and (char.isalnum() or char in "-_") for char in project_id
        )):
            return self.reply(400)
        with closing(sqlite3.connect(self.server.database)) as db, db:
            user = self.user_id(db)
            if user is None:
                return self.reply(401)
            if not write:
                if not project_id:
                    rows = db.execute("SELECT id, revision FROM projects WHERE user_id = ?", (user,))
                    return self.reply(200, {"projects": dict(rows)})
                row = db.execute("SELECT payload FROM projects WHERE user_id = ? AND id = ?",
                                 (user, project_id)).fetchone()
                return self.reply(200, json.loads(row[0])) if row else self.reply(404)
            if self.headers.get("Content-Type", "").split(";", 1)[0] != "application/json":
                return self.reply(415)
            try:
                size = int(self.headers["Content-Length"] or 0)
            except ValueError:
                return self.reply(400)
            if not project_id or size < 1 or size > 100 * 1024 * 1024:
                return self.reply(413)
            try:
                raw = self.rfile.read(size)
                payload = json.loads(raw)
                revision = payload["revision"]
                base = payload["base"]
                project = payload["project"]
                if not isinstance(revision, str) or not re.fullmatch(r"[a-f0-9]{64}", revision):
                    return self.reply(400)
                if not isinstance(project, dict) or not isinstance(project.get("files"), list):
                    return self.reply(400)
            except (ValueError, KeyError, TypeError, RecursionError):
                return self.reply(400)
            db.execute("BEGIN IMMEDIATE")
            current = db.execute("SELECT revision FROM projects WHERE user_id = ? AND id = ?",
                                 (user, project_id)).fetchone()
            if current and current[0] == revision:
                return self.reply(200, {"id": project_id, "revision": revision})
            if current and current[0] != base:
                project_id = "conflict-" + hashlib.sha256((project_id + revision).encode()).hexdigest()
                conflict = db.execute("SELECT 1 FROM projects WHERE user_id = ? AND id = ?",
                                      (user, project_id)).fetchone()
                if conflict:
                    return self.reply(200, {"id": project_id, "revision": revision})
            stored = db.execute("SELECT SUM(length(payload)) FROM projects WHERE user_id = ? AND id <> ?",
                                (user, project_id)).fetchone()[0] or 0
            if stored + size > 512 * 1024 * 1024:
                return self.reply(507)
            db.execute("""INSERT INTO projects(user_id, id, revision, payload) VALUES(?, ?, ?, ?)
                          ON CONFLICT(user_id, id) DO UPDATE SET revision=excluded.revision, payload=excluded.payload""",
                       (user, project_id, revision, raw))
            db.commit()
            self.reply(200, {"id": project_id, "revision": revision})

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/health":
            return self.reply(200, {"status": "ok"})
        if request.path == "/projects":
            return self.projects(request)
        if request.path != "/history":
            return self.reply(404)
        try:
            before = int(parse_qs(request.query).get("before", ["0"])[0])
            if not 0 <= before < 2**63:
                return self.reply(400)
        except ValueError:
            return self.reply(400)
        with closing(sqlite3.connect(self.server.database)) as db:
            user = self.user_id(db)
            if user is None:
                return self.reply(401)
            rows = db.execute("""SELECT id, created, result FROM history
                WHERE user_id = ? AND (? = 0 OR id < ?)
                ORDER BY id DESC LIMIT ?""", (user, before, before, HISTORY_LIMIT)).fetchall()
        self.reply(200, {"history": [
            {"id": item, "created": created, "diagnostics": json.loads(result)}
            for item, created, result in rows
        ]})

    def do_POST(self):
        request = urlsplit(self.path)
        if request.path == "/projects":
            return self.projects(request, write=True)
        if request.path != "/analyze":
            return self.reply(404)
        if self.headers.get("Content-Type", "").split(";", 1)[0] != "application/json":
            return self.reply(415)
        with closing(sqlite3.connect(self.server.database)) as db, db:
            user = self.user_id(db)
            if user is None:
                return self.reply(401)
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= MAX_BODY:
                    return self.reply(413)
                request = json.loads(self.rfile.read(size))
                source = request.get("source") if isinstance(request, dict) else None
                if not isinstance(source, str) or not source.strip() or "\x00" in source:
                    return self.reply(400)
                source.encode("utf-8")
            except (ValueError, UnicodeError, TimeoutError):
                return self.reply(400)
            if not WORKERS.acquire(blocking=False):
                return self.reply(429)
            try:
                diagnostics = analyze(source, self.server.checks)
            except subprocess.TimeoutExpired:
                return self.reply(504)
            except (ValueError, RuntimeError, OSError):
                return self.reply(502)
            finally:
                WORKERS.release()
            result = json.dumps(diagnostics, ensure_ascii=False)
            entry = db.execute(
                "INSERT INTO history (user_id, result) VALUES (?, ?)", (user, result)
            ).lastrowid
            db.commit()
            self.reply(200, {"id": entry, "diagnostics": diagnostics})

    def setup(self):
        super().setup()
        self.connection.settimeout(8)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, required=True)
    command = parser.add_subparsers(dest="command", required=True)
    serve = command.add_parser("serve")
    serve.add_argument("--port", type=int, required=True)
    invite = command.add_parser("invite")
    invite.add_argument("label")
    args = parser.parse_args()
    os.umask(0o077)
    init_database(args.database)
    if args.command == "invite":
        token = secrets.token_urlsafe(32)
        with closing(sqlite3.connect(args.database)) as db, db:
            db.execute(
                "INSERT INTO users (label, token) VALUES (?, ?)",
                (args.label, token_digest(token)),
            )
        print(token)
        return
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.database = args.database
        server.checks = supported_checks()
        server.serve_forever()


if __name__ == "__main__":
    main()
