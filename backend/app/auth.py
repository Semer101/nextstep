"""Account sessions and access checks shared by every workspace router."""

from hashlib import sha256
import secrets
import sqlite3
import time
from threading import BoundedSemaphore

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from argon2.low_level import Type
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, SecretStr

from .database import db_session

router = APIRouter(prefix="/api/auth")
hasher = PasswordHasher(type=Type.ID)
dummy_hash = hasher.hash(secrets.token_urlsafe())
hash_slots = BoundedSemaphore(2)
TTL = 12 * 3600
RESOURCES = {
    "task_id": "tasks",
    "goal_id": "goals",
    "doc_id": "knowledge_documents",
    "plan_id": "plans",
    "execution_id": "workflow_executions",
}


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: SecretStr


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def cookie_name(request: Request) -> str:
    if request.url.scheme == "http" and request.url.hostname in ("localhost", "127.0.0.1", "::1"):
        return "nextstep_dev"
    return "__Host-nextstep"


def require_session(request: Request) -> int:
    token = request.cookies.get(cookie_name(request), "")
    with db_session(request.app.state.settings.db_path) as conn:
        row = conn.execute(
            "SELECT account_id FROM auth_sessions WHERE token_hash=? AND expires_at>?",
            (digest(token), time.time()),
        ).fetchone()
    if not row:
        raise HTTPException(401, "Please sign in.")
    request.state.account_id = row[0]
    request.state.csrf = digest("csrf:" + token)
    if request.method not in ("GET", "HEAD"):
        if not secrets.compare_digest(request.headers.get("x-csrf-token", "").encode(), request.state.csrf.encode()):
            raise HTTPException(403, "Invalid session token. Refresh and try again.")
    return row[0]


def protect_workspace(request: Request, account_id: int = Depends(require_session)):
    # Profile ownership is immutable. Resource IDs are AUTOINCREMENT and never reused.
    with db_session(request.app.state.settings.db_path) as conn:
        for key, value in request.path_params.items():
            if not value.isascii() or not value.isdecimal() or len(value) > 19 or int(value) >= 2**63:
                raise HTTPException(404, "Resource not found.")
            if key == "founder_id":
                query = "SELECT 1 FROM ownership WHERE account_id=? AND founder_id=?"
            elif key in RESOURCES:
                query = f"""SELECT 1 FROM {RESOURCES[key]} r JOIN ownership o
                            ON o.founder_id=r.founder_id WHERE o.account_id=? AND r.id=?"""
            else:
                raise HTTPException(403, "Unknown ownership scope.")
            if not conn.execute(query, (account_id, int(value))).fetchone():
                raise HTTPException(404, "Resource not found.")


def throttle(request: Request, email: str):
    now = int(time.time())
    ip = request.client.host if request.client else "unknown"
    with db_session(request.app.state.settings.db_path) as conn:
        conn.execute("DELETE FROM auth_attempts WHERE attempted_at<=?", (now - 600,))
        for key, limit in (("ip:" + ip, 40), ("email:" + email, 8)):
            count = conn.execute("SELECT COUNT(*) FROM auth_attempts WHERE bucket=?", (digest(key),)).fetchone()[0]
            if count >= limit:
                raise HTTPException(429, "Too many attempts. Try again later.", headers={"Retry-After": "600"})
            conn.execute("INSERT INTO auth_attempts VALUES (?, ?)", (digest(key), now))


def authenticate(request: Request, response: Response, data: Credentials, register: bool):
    # A non-simple header forces cross-origin browsers through the CORS allowlist.
    if request.headers.get("x-nextstep") != "1" or request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(403, "Missing request header.")
    email = str(data.email).casefold()
    password = data.password.get_secret_value()
    if not 12 <= len(password) <= 128 or not password.strip():
        raise HTTPException(422, "Use a password of 12 to 128 characters.")
    throttle(request, email)
    db = request.app.state.settings.db_path
    with db_session(db) as conn:
        row = conn.execute("SELECT * FROM accounts WHERE email=?", (email,)).fetchone()
    with hash_slots:
        if register:
            password_hash = hasher.hash(password)
        else:
            try:
                hasher.verify(row["password_hash"] if row else dummy_hash, password)
            except VerifyMismatchError:
                raise HTTPException(401, "Invalid email or password.") from None
            if not row:
                raise HTTPException(401, "Invalid email or password.")
    name = cookie_name(request)
    token = secrets.token_urlsafe(32)
    with db_session(db) as conn:
        if register:
            try:
                account_id = conn.execute(
                    "INSERT INTO accounts(email,password_hash) VALUES (?,?)", (email, password_hash)
                ).lastrowid
            except sqlite3.IntegrityError:
                raise HTTPException(409, "Unable to register this email.") from None
        else:
            account_id = row["id"]
        conn.execute("DELETE FROM auth_attempts WHERE bucket=?", (digest("email:" + email),))
        conn.execute("DELETE FROM auth_sessions WHERE expires_at<=? OR token_hash=?",
                     (time.time(), digest(request.cookies.get(name, ""))))
        conn.execute("INSERT INTO auth_sessions VALUES (?,?,?)", (digest(token), account_id, int(time.time()) + TTL))
    response.set_cookie(name, token, max_age=TTL, httponly=True, secure=name.startswith("__Host-"), samesite="lax")
    return {"email": email, "csrf": digest("csrf:" + token)}


@router.post("/register", status_code=201)
def register(data: Credentials, request: Request, response: Response):
    return authenticate(request, response, data, True)


@router.post("/login")
def login(data: Credentials, request: Request, response: Response):
    return authenticate(request, response, data, False)


@router.get("/me")
def me(request: Request, account_id: int = Depends(require_session)):
    with db_session(request.app.state.settings.db_path) as conn:
        email = conn.execute("SELECT email FROM accounts WHERE id=?", (account_id,)).fetchone()[0]
    return {"email": email, "csrf": request.state.csrf}


@router.post("/logout", status_code=204, dependencies=[Depends(require_session)])
def logout(request: Request, response: Response):
    name = cookie_name(request)
    with db_session(request.app.state.settings.db_path) as conn:
        conn.execute("DELETE FROM auth_sessions WHERE token_hash=?", (digest(request.cookies[name]),))
    response.delete_cookie(name, secure=name.startswith("__Host-"), httponly=True)
