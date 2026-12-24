import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
import psycopg
from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
AUTH_SECRET = os.getenv("AUTH_SECRET")
AUTH_ALGORITHM = "HS256"
TOKEN_LIFETIME = timedelta(days=7)


def _database_url():
    database_url = os.getenv("DATABASE_URL") or DATABASE_URL
    if not database_url:
        raise HTTPException(status_code=503, detail="Neon database is not configured. Set DATABASE_URL.")
    return database_url


def _auth_secret():
    secret = os.getenv("AUTH_SECRET") or AUTH_SECRET
    if not secret or len(secret) < 32:
        raise HTTPException(status_code=503, detail="Authentication requires an AUTH_SECRET with at least 32 characters.")
    return secret


def _connect():
    return psycopg.connect(_database_url())


def _initialize_users_table(connection):
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS focustube_users (
            id BIGSERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """
    )


def _public_user(row):
    return {"id": str(row[0]), "name": row[1], "email": row[2]}


def _issue_token(user_id):
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": str(user_id), "iat": now, "exp": now + TOKEN_LIFETIME},
        _auth_secret(),
        algorithm=AUTH_ALGORITHM,
    )


def create_account(name: str, email: str, password: str):
    _auth_secret()
    normalized_email = email.strip().lower()
    if len(password.encode("utf-8")) > 72:
        raise HTTPException(status_code=422, detail="Password must be 72 bytes or fewer.")
    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    try:
        with _connect() as connection:
            _initialize_users_table(connection)
            row = connection.execute(
                "INSERT INTO focustube_users (name, email, password_hash) VALUES (%s, %s, %s) "
                "ON CONFLICT (email) DO NOTHING RETURNING id, name, email",
                (name.strip(), normalized_email, password_hash),
            ).fetchone()
    except psycopg.Error as error:
        raise HTTPException(status_code=503, detail="Could not reach the Neon database.") from error

    if row is None:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    return {"access_token": _issue_token(row[0]), "token_type": "bearer", "user": _public_user(row)}


def authenticate(email: str, password: str):
    _auth_secret()
    if len(password.encode("utf-8")) > 72:
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    try:
        with _connect() as connection:
            _initialize_users_table(connection)
            row = connection.execute(
                "SELECT id, name, email, password_hash FROM focustube_users WHERE email = %s",
                (email.strip().lower(),),
            ).fetchone()
    except psycopg.Error as error:
        raise HTTPException(status_code=503, detail="Could not reach the Neon database.") from error

    if row is None or not bcrypt.checkpw(password.encode("utf-8"), row[3].encode("utf-8")):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    return {"access_token": _issue_token(row[0]), "token_type": "bearer", "user": _public_user(row)}


def get_user_from_token(token: str):
    try:
        payload = jwt.decode(token, _auth_secret(), algorithms=[AUTH_ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise jwt.InvalidTokenError("Missing subject")
    except jwt.PyJWTError as error:
        raise HTTPException(status_code=401, detail="Session is invalid or expired.") from error

    try:
        with _connect() as connection:
            row = connection.execute(
                "SELECT id, name, email FROM focustube_users WHERE id = %s",
                (user_id,),
            ).fetchone()
    except psycopg.Error as error:
        raise HTTPException(status_code=503, detail="Could not reach the Neon database.") from error

    if row is None:
        raise HTTPException(status_code=401, detail="Account no longer exists.")
    return _public_user(row)


def update_user_profile(user_id: str, name: str):
    try:
        with _connect() as connection:
            row = connection.execute(
                "UPDATE focustube_users SET name = %s WHERE id = %s "
                "RETURNING id, name, email",
                (name.strip(), user_id),
            ).fetchone()
    except psycopg.Error as error:
        raise HTTPException(status_code=503, detail="Could not reach the Neon database.") from error

    if row is None:
        raise HTTPException(status_code=404, detail="Account no longer exists.")
    return _public_user(row)
