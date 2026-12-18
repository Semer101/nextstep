"""Private Telegram commands, founder settings and scheduled notifications."""
from datetime import datetime, timezone
from html import escape as html_escape
import logging
import re
import secrets
import time
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx
from starlette.concurrency import run_in_threadpool
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from . import repository as repo
from .auth import digest
from .database import db_session

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/founders/{founder_id}/telegram")
hooks = APIRouter(prefix="/api/telegram")
HELP = (
    "<b>NextStep</b> — your founder command center\n\n"
    "Here's what I can do:\n\n"
    "📋 /today — today's top priorities\n"
    "📂 /tasks — all pending tasks (add a page number, e.g. /tasks 2)\n"
    "🗺 /plan — your approved daily plan\n"
    "✅ /done ID — mark a task complete (e.g. /done 12)\n"
    "🚧 /blocked ID — flag a task as blocked\n"
    "🔗 /unlink — disconnect this chat\n"
    "❓ /help — show this menu\n\n"
    "Find task IDs with /tasks or in the NextStep app."
)
CLOCK = r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$"


class Preferences(BaseModel):
    timezone: str = Field(max_length=80)
    daily: str | None = Field(pattern=CLOCK)
    reminder: str | None = Field(pattern=CLOCK)

    @field_validator("timezone")
    @classmethod
    def check_zone(cls, value):
        try:
            ZoneInfo(value)
        except (ValueError, ZoneInfoNotFoundError, OSError):
            raise ValueError("Enter an IANA timezone, e.g. Africa/Addis_Ababa.") from None
        return value


def enabled(cfg):
    return bool(cfg.telegram_bot_token and re.fullmatch(r"[A-Za-z0-9_-]{32,256}", cfg.telegram_webhook_secret))


def scheduled(cfg):
    return enabled(cfg) and len(cfg.scheduler_secret) >= 32 and cfg.scheduler_secret != cfg.telegram_webhook_secret


def verify(actual, expected, ready):
    if not ready:
        raise HTTPException(503, "Integration unavailable.")
    if not secrets.compare_digest(actual.encode(), expected.encode()):
        raise HTTPException(403, "Access denied.")


@router.get("")
def status(founder_id: int, request: Request):
    cfg = request.app.state.settings
    with db_session(cfg.db_path) as db:
        row = db.execute("SELECT timezone,daily,reminder FROM telegram_links WHERE founder_id=?",
                         (founder_id,)).fetchone()
    username = cfg.telegram_username
    return {"enabled": enabled(cfg), "scheduler": scheduled(cfg),
            "username": username if re.fullmatch(r"[a-zA-Z0-9_]{5,32}", username) else "",
            "preferences": dict(row) if row else None}


@router.post("/link")
def issue(founder_id: int, request: Request):
    cfg = request.app.state.settings
    if not enabled(cfg):
        raise HTTPException(503, "Telegram is not configured.")
    token = secrets.token_urlsafe(32)
    expires = int(time.time()) + 300
    with db_session(cfg.db_path) as db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM telegram_links WHERE founder_id=?", (founder_id,)).fetchone():
            raise HTTPException(409, "Disconnect the current chat first.")
        db.execute("INSERT OR REPLACE INTO telegram_tokens VALUES (?,?,?)", (founder_id, digest(token), expires))
    return {"code": token, "expires": expires}


@router.delete("", status_code=204)
def disconnect(founder_id: int, request: Request):
    with db_session(request.app.state.settings.db_path) as db:
        db.execute("DELETE FROM telegram_tokens WHERE founder_id=?", (founder_id,))
        db.execute("DELETE FROM telegram_links WHERE founder_id=?", (founder_id,))


@router.put("")
def configure(founder_id: int, request: Request, prefs: Preferences):
    cfg = request.app.state.settings
    if (prefs.daily or prefs.reminder) and not scheduled(cfg):
        raise HTTPException(503, "Scheduling is not configured.")
    with db_session(cfg.db_path) as db:
        if not db.execute("UPDATE telegram_links SET timezone=?,daily=?,reminder=? WHERE founder_id=?",
                          (prefs.timezone, prefs.daily, prefs.reminder, founder_id)).rowcount:
            raise HTTPException(409, "Connect Telegram first.")
    return prefs


def send(cfg, chat, text):
    # Bypass Client's URL logging. Never propagate transport exceptions or bot responses.
    try:
        request = httpx.Request("POST", f"https://api.telegram.org/bot{cfg.telegram_bot_token}/sendMessage",
                                json={"chat_id": chat, "text": text[:2000],
                                      "parse_mode": "HTML",
                                      "link_preview_options": {"is_disabled": True}},
                                extensions={"timeout": httpx.Timeout(6).as_dict()})
        with httpx.HTTPTransport() as transport:
            response = transport.handle_request(request)
            response.read()
            if response.status_code == 429:
                return "retry"
            return "sent" if response.is_success and response.json().get("ok") is True else "failed"
    except (httpx.ConnectError, httpx.ConnectTimeout):
        return "retry"
    except (httpx.HTTPError, httpx.InvalidURL, ValueError, AttributeError, OSError):
        return "failed"


def esc(text) -> str:
    return html_escape(str(text), quote=False)


def summary(db, fid, command, page=1):
    plan = repo.get_latest_plan_by_status(db, fid, "approved")
    if command == "/plan" and not plan:
        return ("🗺 <b>No approved plan yet</b>\n\n"
                "Generate a plan in NextStep and approve it — then /plan shows your "
                "daily priorities here.")
    tasks = {t.id: t for t in repo.list_tasks(db, fid) if t.status != "completed"}
    ordered = [tasks[i.task_id] for i in plan.items if not i.is_deferred and i.task_id in tasks] if plan else []
    if command == "/plan":
        heading = "🗺 <b>Approved plan</b>\n" + esc(plan.summary[:600])
    else:
        pending = sorted(tasks.values(), key=lambda t: (t.deadline or "9999", -["low","medium","high","critical"].index(t.importance)))
        if command == "/tasks":
            heading, ordered = "📋 <b>Pending tasks</b>", pending
        else:
            heading = "🎯 <b>Today's priorities</b>"
            ordered = (ordered or pending)[:5]
    start = (page - 1) * 7
    lines = [f"#{t.id} {esc(t.title[:85])} ({t.status}{', delayed' if t.is_delayed else ''}, due {t.deadline or 'not set'})"
             for t in ordered[start:start + 7]]
    if len(ordered) > start + 7:
        lines.append(f"More: /tasks {page + 1}" if command == "/tasks" else "See remaining tasks in NextStep.")
    return heading + "\n" + ("\n".join(lines) or "✨ No pending tasks — you're all caught up.")


def command_reply(db, chat, text):
    parts = text.split()
    if not parts:
        return HELP
    cmd = parts[0].lower()
    arg = parts[1] if len(parts) == 2 else ""
    link = db.execute("SELECT founder_id FROM telegram_links JOIN ownership USING(founder_id) WHERE chat_id=?",
                      (chat,)).fetchone()
    if cmd == "/help":
        return HELP
    if cmd == "/start":
        if link:
            return "Already connected. Use /unlink before changing workspaces."
        row = db.execute("SELECT founder_id FROM telegram_tokens WHERE token_hash=? AND expires_at>?",
                         (digest(arg), time.time())).fetchone()
        if not row:
            return ("🔗 That code is invalid or expired.\n\n"
                    "Open NextStep → Founder Setup → Connect Telegram for a fresh code.")
        db.execute("DELETE FROM telegram_tokens WHERE founder_id=?", (row[0],))
        db.execute("INSERT INTO telegram_links(founder_id,chat_id) VALUES (?,?)", (row[0], chat))
        return ("✅ <b>Connected</b> to " + esc(repo.get_founder(db, row[0]).business_name) +
                ".\n\nSend /help to see what I can do.")
    if not link:
        return ("🔗 Connect a workspace in NextStep Founder Setup first, "
                "then send your code here as /start CODE.")
    fid = link[0]
    if cmd == "/unlink":
        db.execute("DELETE FROM telegram_links WHERE chat_id=?", (chat,))
        return "👋 Disconnected. Send /start CODE anytime to reconnect."
    if cmd in ("/today", "/tasks", "/plan"):
        if cmd == "/tasks" and len(parts) > 1:
            if not re.fullmatch(r"[1-9][0-9]{0,5}", arg):
                return "Usage: /tasks or /tasks PAGE (e.g. /tasks 2)"
            return summary(db, fid, cmd, int(arg))
        return summary(db, fid, cmd)
    if cmd in ("/done", "/blocked"):
        if not re.fullmatch(r"[1-9][0-9]{0,17}", arg):
            return f"Usage: {cmd} TASK_ID — find IDs with /tasks."
        state = "completed" if cmd == "/done" else "blocked"
        changed = db.execute(
            """UPDATE tasks SET status=?, updated_at=?,
               is_delayed=CASE WHEN ?='completed' THEN 0 ELSE is_delayed END
               WHERE id=? AND founder_id=?""",
            (state, repo.utc_now_iso(), state, int(arg), fid),
        ).rowcount
        if not changed:
            return "Task not found — check the ID with /tasks."
        return (f"✅ Task #{arg} marked as completed." if cmd == "/done"
                else f"🚧 Task #{arg} marked as blocked.")
    return HELP


@hooks.post("/webhook")
async def webhook(request: Request):
    cfg = request.app.state.settings
    verify(request.headers.get("X-Telegram-Bot-Api-Secret-Token", ""), cfg.telegram_webhook_secret, enabled(cfg))
    try:
        update = await request.json()
        msg = update["message"]
        sender, chat, uid = msg["from"], msg["chat"], update["update_id"]
        cid, text = chat["id"], msg["text"]
        if (chat["type"] != "private" or sender["id"] != cid or sender["is_bot"]
                or type(cid) is not int or not 0 < cid < 2**53 or type(uid) is not int
                or not 0 <= uid < 2**63 or not isinstance(text, str) or "forward_origin" in msg):
            return {"ignored": True}
    except (KeyError, TypeError, ValueError):
        return {"ignored": True}
    return await run_in_threadpool(process, cfg, uid, cid, text)


def process(cfg, uid, cid, text):
    with db_session(cfg.db_path) as db:
        if not db.execute("INSERT OR IGNORE INTO telegram_updates VALUES (?,?)", (uid, int(time.time()))).rowcount:
            return {"duplicate": True}
        reply = command_reply(db, cid, text)
    result = send(cfg, cid, reply)
    # Acknowledge committed mutations even if Telegram could not deliver the reply.
    if result != "sent":
        logger.warning("Telegram command reply could not be delivered")
    return {"delivery": result}


def utc_now():
    return datetime.now(timezone.utc)


@hooks.post("/schedule")
def schedule(request: Request):
    cfg = request.app.state.settings
    verify(request.headers.get("authorization", ""), "Bearer " + cfg.scheduler_secret, scheduled(cfg))
    now = utc_now()
    counts = {"sent": 0, "retry": 0, "failed": 0}
    with db_session(cfg.db_path) as db:
        links = db.execute("SELECT founder_id,chat_id FROM telegram_links WHERE daily IS NOT NULL OR reminder IS NOT NULL").fetchall()
    for fid, chat in links:
        for kind in ("daily", "reminder"):
            with db_session(cfg.db_path) as db:
                db.execute("BEGIN IMMEDIATE")
                link = db.execute("SELECT * FROM telegram_links JOIN ownership USING(founder_id) WHERE founder_id=? AND chat_id=?",
                                  (fid, chat)).fetchone()
                if not link or not link[kind]:
                    continue
                local = now.astimezone(ZoneInfo(link["timezone"]))
                if local.strftime("%H:%M") < link[kind]:
                    continue
                key = (fid, local.date().isoformat(), kind)
                if kind == "reminder" and not repo.get_latest_plan_by_status(db, fid, "approved"):
                    continue
                if not db.execute("""INSERT INTO telegram_deliveries VALUES (?,?,?,'claimed')
                                  ON CONFLICT DO UPDATE SET state='claimed' WHERE state='retry'""", key).rowcount:
                    continue
                message = summary(db, fid, "/today" if kind == "daily" else "/plan")
            # Commit claim before I/O. Never retry an ambiguous transport outcome.
            result = send(cfg, chat, message)
            counts[result] += 1
            with db_session(cfg.db_path) as db:
                db.execute("UPDATE telegram_deliveries SET state=? WHERE founder_id=? AND local_day=? AND kind=?",
                           (result, *key))
    if counts["retry"] or counts["failed"]:
        logger.warning("Telegram scheduler delivery totals %s", counts)
    return counts
