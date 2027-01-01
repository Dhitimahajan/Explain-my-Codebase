"""Private conversation turns bound to a verified account and immutable source scope."""
import json
import os
from contextlib import closing
from hashlib import sha256
from pathlib import Path
from threading import Lock

import requests
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException

from app import db
from app.auth import public_config
from app.core.ingester import redact, parse_github_url

_key_lock = Lock()


def verify_existing_key(conn, cipher):
    """Check a signed token from each local store without decrypting user content."""
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    for table, query in (
        ("companion", "SELECT encrypted FROM companion LIMIT 1"),
        ("private_turns", "SELECT payload FROM private_turns LIMIT 1"),
    ):
        if table not in tables:
            continue
        row = conn.execute(query).fetchone()
        if row is not None:
            if cipher is None or not isinstance(row[0], bytes):
                raise InvalidToken()
            # Fernet verifies the signature before returning a timestamp.
            cipher.extract_timestamp(row[0])


def local_cipher(conn, *, writing=False):
    # Keep the key outside the checkout and local metadata database.
    root = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "ExplainMyCodebase"
    path = root / "history.key"
    with _key_lock:
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        if not path.exists():
            # First use is safe. A populated restore needs the original key.
            verify_existing_key(conn, None)
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as out:
                out.write(Fernet.generate_key())
        cipher = Fernet(path.read_bytes())
        if writing:
            verify_existing_key(conn, cipher)
        return cipher


def scope_for(repo):
    url = repo["source_url"]
    if url.startswith(("https://","http://")) or not Path(url).is_absolute():
        url = parse_github_url(url)[0].lower()
    key = [repo["owner"], url, repo["architecture"]["index"]["revision"]]
    return sha256(json.dumps(key).encode()).hexdigest()


def local(method, scope, thread, payload):
    with closing(db.connect()) as conn, conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS private_turns (
            id INTEGER PRIMARY KEY, scope TEXT, thread TEXT, payload BLOB)""")
        cipher = local_cipher(conn, writing=method == "POST")
        if method == "POST":
            raw = json.dumps([scope,thread,payload]).encode()
            conn.execute("INSERT INTO private_turns(scope,thread,payload) VALUES(?,?,?)",
                         (scope,thread,cipher.encrypt(raw)))
            conn.execute("""DELETE FROM private_turns WHERE scope=? AND id NOT IN
                (SELECT id FROM private_turns WHERE scope=? ORDER BY id DESC LIMIT 96)""",(scope,scope))
        elif method == "DELETE":
            conn.execute("DELETE FROM private_turns WHERE scope=? AND thread=?", (scope,thread))
        else:
            rows = []
            for key, data in conn.execute("SELECT thread,payload FROM private_turns WHERE scope=? ORDER BY id DESC LIMIT 96",(scope,)):
                owner_scope, saved, turn = json.loads(cipher.decrypt(data))
                if (owner_scope,saved)==(scope,key):
                    rows.append(dict(thread=key,payload=turn))
            return rows


def storage(repo, authorization, method="GET", thread=None, payload=None):
    scope = scope_for(repo)
    if payload:
        payload = {k:payload[k] for k in ("revision","query","answer","citations","steps","provider")}
        payload["query"] = redact(payload["query"])
        payload["answer"] = redact(payload["answer"])
    if db.storage_backend("COPILOT_HISTORY_STORE") == "local":
        try:
            return local(method,scope,thread,payload)
        except (OSError, InvalidToken, db.sqlite3.Error, ValueError):
            raise HTTPException(503,"Local conversation storage unavailable.") from None
    config = public_config()
    if not config["url"] or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in to access history.")
    params = {"scope":"eq."+scope}
    if method=="GET":
        params.update(select="thread,payload",order="id.desc",limit=96)
    elif method=="DELETE":
        params.update(thread="eq."+thread)
    else:
        params={}
    try:
        res=requests.request(method,config["url"]+"/rest/v1/copilot_turns",
            headers={"Authorization":authorization,"apikey":config["key"]},params=params,
            json=dict(scope=scope,thread=thread,payload=payload) if payload else None,
            allow_redirects=False,timeout=8)
        if 200<=res.status_code<300:
            return res.json() if method=="GET" else None
    except (requests.RequestException,ValueError):
        pass
    raise HTTPException(503,"Private conversation storage unavailable.")


def read(repo, authorization):
    from app.core.grounding import validate
    groups = {}
    for row in reversed(storage(repo,authorization)):
        turn, key = row["payload"],row["thread"]
        try:
            if turn["revision"]!=repo["architecture"]["index"]["revision"]:
                continue
            turn["citations"]=validate(repo,turn["citations"])
            if not all(isinstance(turn[k],str) for k in ("query","answer","provider")) or not isinstance(turn["steps"],list):
                continue
        except (KeyError,TypeError,ValueError):
            continue
        turn["repo_id"]=repo["repo_id"]
        groups[key]=(groups.pop(key,[])+[turn])[-12:]
    return dict(list(groups.items())[-8:])
