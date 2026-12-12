"""Verify bearer sessions against the configured Supabase Auth project."""
import os

from fastapi import Header, HTTPException
import requests


def public_config():
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
    if not url.startswith("https://") or not key.startswith("sb_publishable_"):
        return {"url": "", "key": "", "providers": []}
    providers = {name.strip().lower() for name in os.getenv("SUPABASE_OAUTH_PROVIDERS", "").split(",")}
    return {"url": url, "key": key, "providers": [p for p in ("google", "github") if p in providers]}


def current_user(authorization: str = Header(default="")) -> str:
    if not authorization.startswith("Bearer ") or not authorization[7:].strip():
        raise HTTPException(401, "Sign in to access this workspace.")
    config = public_config()
    if not config["url"]:
        raise HTTPException(503, "Account access is awaiting configuration.")
    try:
        response = requests.get(config["url"] + "/auth/v1/user",
                                headers={"apikey": config["key"], "Authorization": authorization},
                                timeout=8, allow_redirects=False)
        if response.status_code in (401, 403):
            raise HTTPException(401, "Your session has expired.")
        if response.status_code != 200:
            raise HTTPException(503, "Authentication temporarily unavailable.")
        identity = response.json().get("id")
    except (requests.RequestException, ValueError):
        raise HTTPException(503, "Authentication temporarily unavailable.")
    if not identity:
        raise HTTPException(401, "Invalid session.")
    return identity

