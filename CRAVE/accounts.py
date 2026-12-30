"""Local, single-worker demo. Sessions expire after two hours or on restart."""
from contextlib import contextmanager
from pathlib import Path
import secrets
import threading
import time

import mysql.connector
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field, SecretStr
from pwdlib import PasswordHash

HOME = Path.home() / ".crave-local"
router = APIRouter()
hasher = PasswordHash.recommended()
dummy = hasher.hash(secrets.token_urlsafe(24))
sessions = {}
lock = threading.Lock()
TTL = 7200
COOKIE = "crave_session"


@contextmanager
def query():
    try:
        with mysql.connector.connect(host="localhost", port=3306, user="crave_app",
                password=(HOME / "mysql-password").read_text().strip(),
                database="crave_db", connection_timeout=5) as db:
            with db.cursor(dictionary=True) as cursor:
                yield cursor
                db.commit()
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            raise HTTPException(409, "Username or email already registered.") from None
        raise
    except (OSError, mysql.connector.Error):
        raise HTTPException(503, "Check MySQL and run setup_crave.py.") from None


class Login(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_.-]{3,50}$")
    password: SecretStr = Field(min_length=8, max_length=128)


class Registration(Login):
    email: EmailStr = Field(max_length=100)


def current(request: Request):
    with lock:
        entry = sessions.get(request.cookies.get(COOKIE))
        if entry and entry[0] > time.monotonic():
            return entry[1]
    raise HTTPException(401, "Please log in.")


@router.post("/register", status_code=201)
def register(data: Registration):
    digest = hasher.hash(data.password.get_secret_value())
    with query() as c:
        c.execute("INSERT INTO users (username,email,password_hash) VALUES (%s,%s,%s)",
                  (data.username, str(data.email), digest))
        return {"user_id": c.lastrowid, "username": data.username}


@router.post("/login")
def login(data: Login, request: Request, response: Response):
    with query() as c:
        c.execute("SELECT user_id,username,email,password_hash FROM users WHERE username=%s",
                  (data.username,))
        user = c.fetchone()
    digest = user.pop("password_hash") if user else dummy
    if not hasher.verify(data.password.get_secret_value(), digest) or not user:
        raise HTTPException(401, "Invalid username or password.")
    token = secrets.token_urlsafe(32)
    now = time.monotonic()
    with lock:
        sessions.pop(request.cookies.get(COOKIE), None)
        for key in [key for key, value in sessions.items() if value[0] <= now]:
            del sessions[key]
        sessions[token] = (now + TTL, user)
    response.set_cookie(COOKIE, token, httponly=True, samesite="strict", max_age=TTL)
    return user


@router.get("/me")
def me(user=Depends(current)):
    return user


@router.post("/logout")
def logout(request: Request, response: Response):
    with lock:
        sessions.pop(request.cookies.get(COOKIE), None)
    response.delete_cookie(COOKIE)
    return {"message": "Signed out"}
