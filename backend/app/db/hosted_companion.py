"""Opt-in encrypted documents via PostgREST, using the caller's verified session."""
import json
import os

import requests
from cryptography.fernet import Fernet, InvalidToken, MultiFernet
from fastapi import HTTPException

from app.auth import public_config

MAX_CIPHERTEXT = 1024 * 1024


def keyring():
    """Encrypt with the first key and allow older keys during rotation."""
    keys = os.getenv("COMPANION_ENCRYPTION_KEYS", "").split(",")
    try:
        return MultiFernet([Fernet(key.strip().encode("ascii")) for key in keys])
    except (ValueError, TypeError):
        raise HTTPException(503, "Private storage keys are unavailable.") from None


def conflict():
    return HTTPException(409, "Private record changed. Reload before saving.")


def request(session, url, method, filters, body=None):
    response = session.request(method, url, params=filters, json=body,
                               allow_redirects=False, timeout=(4, 10))
    if response.status_code == 401:
        raise HTTPException(401, "Your session has expired.")
    if response.status_code == 409 or (response.status_code == 400 and
                                       response.json().get("code") == "P0001"):
        raise conflict()
    if response.status_code not in (200, 201):
        raise HTTPException(503, "Private storage unavailable.")
    rows = response.json()
    if not isinstance(rows, list) or len(rows) > 1:
        raise ValueError()
    if not rows and method != "GET":
        raise conflict()
    return rows[0] if rows else None


def read_payload(row, keys, binding, schema):
    encoded = row["ciphertext"]
    if not isinstance(encoded, str) or not encoded.startswith("\\x") or len(encoded) > 2 * MAX_CIPHERTEXT + 2:
        raise ValueError()
    envelope = json.loads(keys.decrypt(bytes.fromhex(encoded[2:])))
    if envelope["binding"] != binding:
        raise ValueError()
    return schema.model_validate(envelope["document"])


def hosted_document(owner, kind, scope, model, value, *, authorization, erase, schema, versioned):
    config = public_config()
    if not isinstance(authorization, str) or not authorization.startswith("Bearer ") or not authorization[7:].strip():
        raise HTTPException(401, "Sign in to access private records.")
    if not config["url"] or not config["key"]:
        raise HTTPException(503, "Private storage unavailable.")
    keys = keyring()
    url = config["url"] + "/rest/v1/companion_documents"
    filters = {"owner_id": "eq." + owner, "scope": "eq." + scope, "kind": "eq." + kind}
    try:
        with requests.Session() as session:
            session.trust_env = False
            session.headers.update({"Authorization": authorization, "apikey": config["key"],
                                    "Prefer": "return=representation"})
            columns = "revision" if erase else "revision,ciphertext"
            row = request(session, url, "GET", dict(filters, select=columns))
            revision = row["revision"] if row is not None else 0
            if type(revision) is not int or revision < (1 if row is not None else 0):
                raise ValueError()
            match = dict(filters, revision=f"eq.{revision}", select="revision")
            if erase:
                if row is not None:
                    request(session, url, "DELETE", match)
                return model()

            # Bind the encrypted body to its principal, snapshot, kind and revision.
            # A copied ciphertext must not be accepted under another row's metadata.
            binding = [1, owner, kind, scope, revision]
            if row is not None:
                current = read_payload(row, keys, binding, schema or model)
                if kind == "study" and current.version != revision:
                    raise ValueError()
            if value is None:
                return current if row is not None else model()
            if versioned:
                if value.version != revision:
                    raise conflict()
                value = value.model_copy(update={"version": revision + 1})

            binding[-1] = revision + 1
            payload = {"binding": binding, "document": value.model_dump(mode="json")}
            raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
            sealed = keys.encrypt(raw)
            if len(sealed) > MAX_CIPHERTEXT:
                raise HTTPException(413, "Private record too large. Shorten your notes before saving.")
            body = {"ciphertext": "\\x" + sealed.hex()}
            if row is None:
                # Server defaults assign owner_id from auth.uid() and revision 1.
                result = request(session, url, "POST", {"select": "revision"},
                                 dict(body, kind=kind, scope=scope))
            else:
                result = request(session, url, "PATCH", match, dict(body, revision=revision + 1))
            if result["revision"] != revision + 1:
                raise ValueError()
            return value
    except (requests.RequestException, InvalidToken, ValueError, KeyError, TypeError, AttributeError, OverflowError):
        # Never propagate gateway bodies, user data or headers to the UI.
        raise HTTPException(503, "Private storage unavailable.") from None
