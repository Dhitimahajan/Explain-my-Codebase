from fastapi import Depends, Header
from app.core.progress import stream_analysis, progress
from app.core.dialogue import conversation
from app.db import conversations
from app.db.companion import Preferences, document
from app.auth import current_user
import re
from typing import Literal
from app.core.review_answers import review_answer
from app.core.grounding import validate, selected_chunk, call_path, describe_path, teaching_notes
from typing import List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.api.routes_repo import REPO_CACHE
from app.core.vector_store import get_or_create_vector_store
from app.core.evidence import citation, is_greeting, is_license, query_terms, tokens
from app.core.llm_service import llm_service, local_result

router = APIRouter(prefix="/api/chat", tags=["Copilot & Chat"])


@router.get("/preferences")
def preferences(owner: str = Depends(current_user),
                authorization: str = Header(default="")):
    return document(owner, "preferences", Preferences, authorization=authorization)


@router.post("/preferences")
def save_preferences(value: Preferences, owner: str = Depends(current_user),
                     authorization: str = Header(default="")):
    return document(owner, "preferences", Preferences, value, authorization=authorization)


@router.post("/preferences/erase")
def erase_preferences(owner: str = Depends(current_user),
                      authorization: str = Header(default="")):
    return document(owner, "preferences", Preferences, erase=True, authorization=authorization)


class Attempt(BaseModel):
    question: str | None = Field(None, max_length=1200)
    difficulty: Literal["Beginner", "Intermediate", "Advanced"] | None = None
    hints: int | None = Field(None, ge=0, le=2)
    path: str = Field(max_length=1024)
    topic: str = Field(max_length=64)
    correct: bool
    at: int = Field(ge=0, le=8640000000000000)


class JournalEntry(BaseModel):
    path: str = Field(max_length=1024)
    start: int = Field(ge=1)
    end: int = Field(ge=1)
    kind: Literal["Note", "Bookmark", "Explanation"]
    text: str = Field(min_length=1, max_length=8000)
    at: int = Field(ge=0, le=8640000000000000)


class Study(BaseModel):
    version: int = Field(default=0, ge=0)
    entries: list[JournalEntry] = Field(default_factory=list, max_length=100)
    attempts: list[Attempt] = Field(default_factory=list, max_length=200)
    revision: str = Field(max_length=100)
    completed: list[str] = Field(default_factory=list, max_length=50)
    review: list[str] = Field(default_factory=list, max_length=50)


@router.get("/{repo_id}/study")
def read_study(repo_id: str, owner: str = Depends(current_user),
               authorization: str = Header(default="")):
    repo = owned(repo_id, owner)
    revision = repo["architecture"]["index"]["revision"]
    return document(owner, conversations.scope_for(repo), lambda: Study(revision=revision),
                    schema=Study, authorization=authorization)


@router.post("/{repo_id}/study")
def save_study(repo_id: str, value: Study, owner: str = Depends(current_user),
               authorization: str = Header(default="")):
    repo = owned(repo_id, owner)
    if value.revision != repo["architecture"]["index"]["revision"]:
        raise HTTPException(409, "Reopen the current snapshot.")
    if any(path not in repo["files_by_path"] for path in value.completed + value.review + [a.path for a in value.attempts]):
        raise HTTPException(422, "Unknown lesson.")
    for entry in value.entries:
        file = repo["files_by_path"].get(entry.path)
        if not file or not entry.start <= entry.end <= file["loc"]:
            raise HTTPException(422, "Invalid journal source.")
    return document(owner, conversations.scope_for(repo), Study, value, versioned=True, authorization=authorization)


class ChatMessage(BaseModel):
    role: str
    content: str


class Selection(BaseModel):
    path: str = Field(max_length=1024)
    start: int = Field(ge=1)
    end: int = Field(ge=1)
    revision: str = Field(max_length=80)


class ChatQueryRequest(BaseModel):
    repo_id: str
    query: str = Field(min_length=1, max_length=8000)
    selection: Selection | None = None
    mode: Literal["Beginner", "Intermediate", "Advanced"] = "Intermediate"
    thread: str | None = Field(None, pattern=r"^[a-zA-Z0-9_-]{1,48}$")
    history: Optional[List[ChatMessage]] = Field(default_factory=list)


class FlowExplanationRequest(BaseModel):
    repo_id: str
    topic: str = Field(min_length=1, max_length=8000)


def owned(repo_id, owner):
    repo = REPO_CACHE.get(repo_id)
    if not repo or repo["owner"] != owner:
        raise HTTPException(404, "Repository not found.")
    return repo


@router.get("/{repo_id}/threads")
def list_threads(repo_id: str, owner: str = Depends(current_user), authorization: str = Header(default='')):
    return conversations.read(owned(repo_id,owner),authorization)


@router.post("/{repo_id}/clear/{thread}")
def clear_thread(repo_id: str, thread: str, owner: str = Depends(current_user), authorization: str = Header(default='')):
    conversations.storage(owned(repo_id,owner),authorization,"DELETE",thread)
    return {"ok": True}


def overview_answer(repo):
    groups = []
    citations = []
    for category, files in repo["modules"].items():
        source_files = [f for f in files if f["loc"] and not is_license(f["path"])][:3]
        if source_files:
            groups.append(f'- **{category}** — ' + ", ".join(f'`{f["path"]}`' for f in source_files))
            citations.extend(citation(f["path"], 1, 1) for f in source_files)
    return local_result(repo["architecture"]["summary"] + "\n\n" + "\n".join(groups), citations)


@router.post("/query")
def chat_with_codebase(payload: ChatQueryRequest, owner: str = Depends(current_user),
                       authorization: str = Header(default=''), accept: str = Header(default="")):
    owned(payload.repo_id, owner)
    if accept == "application/x-ndjson":
        return stream_analysis(lambda p, user: answer(p, user, authorization, True), payload, owner)
    return answer(payload, owner, authorization)


def answer(payload, owner, authorization, stream=False):
    """
    RAG-powered conversational endpoint for codebase queries.
    Retrieves relevant code chunks and synthesizes an architectural explanation.
    """
    repo_id = payload.repo_id
    repo_data = owned(repo_id, owner)
    index = repo_data["architecture"]["index"]
    threads = conversations.read(repo_data,authorization) if payload.thread else {}
    history = threads.get(payload.thread, [])
    query = payload.query
    prefs = preferences(owner, authorization)
    if not prefs.enabled:
        prefs = Preferences()
    dialogue = conversation(query, prefs, history)
    last = next((turn for turn in reversed(history) if turn["citations"]), None)
    if last and not payload.selection and re.search(
            r"\b(it|its|that|those|them|this|there|more|again|simpler|answer|reveal|samjhao)\b"
            r"|^\s*(why|how|next|explain|go on)[?!. ]*$", query, re.I):
        ref = last["citations"][0]
        query += " " + ref["file_path"] + " " + last["query"][:180]
        if re.fullmatch(r"\s*(why|how|next|explain|go on|show (the )?answer|reveal|simpler|more)[?!. ]*",
                        payload.query, re.I):
            payload.selection = Selection(path=ref["file_path"], start=ref["start_line"],
                                          end=ref["end_line"], revision=index["revision"])
    chosen = selected_chunk(repo_data, payload.selection) if payload.selection else None
    retrieved_chunks = []
    path = []
    review = review_answer(repo_data, payload.selection, payload.query)
    if review:
        result = review
    elif is_greeting(payload.query):
        result = local_result(f"Hello! I’m {prefs.name}. Which file or function would you like to explore?")
    elif re.fullmatch(r"\s*(?:(?:explain|describe|show|give me|what is)\s+)?(?:an? |the )?(?:overall )?"
                      r"(?:(?:project|repository|repo|system) )?(?:overview|architecture)(?: of (?:this|the) (?:repository|project|repo|codebase))?[.?!\s]*",
                      payload.query, re.IGNORECASE):
        result = overview_answer(repo_data)
    elif re.search(r"\b(trace|execution flow|request lifecycle|call sequence|called|callers|what happens when|process a request)\b", query, re.I):
        path = call_path(index, query, payload.selection)
        result = describe_path(path)
    else:
        retrieved_chunks = [chosen] if chosen else (repo_data.get("store") or get_or_create_vector_store(repo_id)).search(query, top_k=7)
        result = llm_service.answer_query(query, retrieved_chunks, repo_data["repo_name"],
                                          repo_data["modules"], payload.mode, dialogue, stream,
                                          local_only=bool(repo_data.get("git", {}).get("connected")))
        if result["citations"]:
            ref = result["citations"][0]
            path = call_path(index, query, Selection(path=ref["file_path"],start=ref["start_line"],
                             end=ref["end_line"],revision=index["revision"]))
    refs = validate(repo_data, result["citations"])
    if len(refs) != min(12,len(result["citations"])):
        result = local_result("The reference could not be validated. Select the source again.")
        refs = []
        path = []
    if refs:
        depth = "Beginner" if prefs.tone == "Beginner-friendly" else payload.mode
        if {"confused", "frustrated"}.intersection(dialogue["signals"]) and prefs.tone == "Adaptive":
            depth = "Beginner"
        notes = teaching_notes(refs[0], path, depth, payload.query)
        # Keep private free text out of model prompts and stored answers.
        needs_help = query_terms(prefs.difficulties) & query_terms(payload.query)
        if needs_help and depth != "Beginner":
            notes = teaching_notes(refs[0], path, "Beginner", payload.query) or notes
        if prefs.style == "Hint first" and not re.search(r"\b(answer|reveal|solution)\b", payload.query, re.I):
            clue = "What value is returned?" if "return" in refs[0]["snippet"] else "Which names are introduced here?"
            result = local_result(f"**Hint** · Start at {refs[0]['preview']}. {clue} Ask for the answer when ready.", refs)
        elif prefs.style == "Step by step":
            result["answer"] = "**1. Read the source**\n\n" + result["answer"] + "\n\n**2. Check your understanding**" + (notes or f" Compare the explanation with {refs[0]['preview']}.")
        elif prefs.style != "Direct":
            result["answer"] += notes
    response = {
        "steps": [site["id"] for site in path],
        "revision": index["revision"],
        "repo_id": repo_id,
        "query": payload.query,
        "answer": result["answer"],
        "citations": refs,
        "provider": result.get("provider", llm_service.active_provider),
        "retrieved_chunks": [
            {
                "chunk_id": c["chunk_id"],
                "file_path": c["file_path"],
                "start_line": c["start_line"],
                "end_line": c["end_line"],
                "symbol": c.get("symbol", ""),
                "score": c.get("relevance_score", 0),
            }
            for c in retrieved_chunks
        ],
    }
    progress()  # Honor disconnects before persisting a streamed turn.
    if payload.thread:
        conversations.storage(repo_data,authorization,"POST",payload.thread,response)
    return response


@router.post("/explain-flow")
def explain_codebase_flow(payload: FlowExplanationRequest, owner: str = Depends(current_user)):
    """
    Find a source-backed call site for the requested topic.
    """
    repo_id = payload.repo_id
    if REPO_CACHE.get(repo_id, {}).get("owner") != owner:
        raise HTTPException(status_code=404, detail="Repository not found.")

    repo_data = REPO_CACHE[repo_id]
    result = describe_path(call_path(repo_data["architecture"]["index"], payload.topic))

    return {
        "repo_id": repo_id,
        "topic": payload.topic,
        "flow_explanation": result["answer"],
        "citations": validate(repo_data, result["citations"]),
        "provider": result.get("provider", llm_service.active_provider),
    }
