"""Account-bound private documents. Never use a client-supplied account identifier."""
import json
import os
from contextlib import closing
from hashlib import sha256
from typing import Literal

from cryptography.fernet import InvalidToken
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app import db
from app.db.conversations import local_cipher
from app.db.hosted_companion import hosted_document


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field("Codie", max_length=32)
    tone: Literal["Adaptive", "Professional", "Casual", "Beginner-friendly",
                  "Humorous", "Gen Z", "Hinglish"] = "Adaptive"
    style: Literal["Balanced", "Hint first", "Direct", "Step by step"] = "Balanced"

    enabled: bool = True
    experience: Literal["Workspace", "Beginner", "Intermediate", "Advanced"] = "Workspace"
    languages: str = Field("", max_length=200)
    goals: str = Field("", max_length=400)
    studied: str = Field("", max_length=400)
    difficulties: str = Field("", max_length=400)
    progress: str = Field("", max_length=400)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        name = " ".join(value.split()) or "Codie"
        if not all(c.isalnum() or c in " .-'’" for c in name):
            raise ValueError("Use letters, numbers, spaces, periods, apostrophes or hyphens.")
        return name


def document(owner, section, model, value=None, *, authorization="", erase=False, schema=None, versioned=False):
    key = sha256(json.dumps([owner, section]).encode()).hexdigest()
    store = os.getenv("COMPANION_STORE", "local")
    if store == "supabase":
        kind = "memory" if section == "preferences" else "study"
        return hosted_document(owner, kind, key, model, value, authorization=authorization,
                               erase=erase, schema=schema, versioned=versioned)
    if store != "local":
        raise HTTPException(503, "Private storage unavailable.")
    try:
        with closing(db.connect()) as conn, conn:
            conn.execute("CREATE TABLE IF NOT EXISTS companion (scope TEXT PRIMARY KEY, encrypted BLOB)")
            if erase:
                conn.execute("DELETE FROM companion WHERE scope=?", (key,))
                return model()
            if value is not None:
                if versioned:
                    conn.execute("BEGIN IMMEDIATE")
                    current = conn.execute("SELECT encrypted FROM companion WHERE scope=?", (key,)).fetchone()
                    version = 0
                    if current:
                        saved, data = json.loads(local_cipher().decrypt(current[0]))
                        if saved != key:
                            raise InvalidToken()
                        version = data.get("version", 0)
                    if version != value.version:
                        raise HTTPException(409, "Study record changed. Reopen Learning Lab.")
                    value = value.model_copy(update={"version": version + 1})
                raw = json.dumps([key, value.model_dump()]).encode()
                conn.execute("INSERT OR REPLACE INTO companion VALUES (?,?)",
                             (key, local_cipher().encrypt(raw)))
                return value
            row = conn.execute("SELECT encrypted FROM companion WHERE scope=?", (key,)).fetchone()
            if not row:
                return model()
            saved, data = json.loads(local_cipher().decrypt(row[0]))
            if saved != key:
                raise InvalidToken()
            return (schema or model).model_validate(data)
    except (db.sqlite3.Error, OSError, InvalidToken, ValueError):
        raise HTTPException(503, "Private storage unavailable.") from None
