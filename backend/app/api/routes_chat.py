from fastapi import Depends
from app.auth import current_user
import re
from typing import List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.api.routes_repo import REPO_CACHE
from app.core.vector_store import get_or_create_vector_store
from app.core.evidence import citation, is_greeting, is_license, query_terms, tokens
from app.core.llm_service import llm_service, local_result

router = APIRouter(prefix="/api/chat", tags=["Copilot & Chat"])


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatQueryRequest(BaseModel):
    repo_id: str
    query: str = Field(min_length=1, max_length=8000)
    history: Optional[List[ChatMessage]] = Field(default_factory=list)


class FlowExplanationRequest(BaseModel):
    repo_id: str
    topic: str = Field(min_length=1, max_length=8000)


def trace_answer(topic, repo):
    terms = query_terms(topic)
    sites = repo["call_sites"]
    if terms:
        def score(site):
            return len(terms.intersection(tokens(" ".join([site["caller"], site["callee"], site["file_path"]]))))
        sites = sorted((site for site in sites if score(site)), key=score, reverse=True)
    if not sites:
        return local_result("I couldn't verify a Python call site for this flow in the scanned source.")
    site = sites[0]
    ref = citation(site["file_path"], site["start_line"], site["end_line"], site["caller"])
    return local_result(f'Inside `{site["caller"]}`, the source calls `{site["callee"]}` '
                        f'at `{ref["preview"]}`. This is a static call site. '
                        "The scan cannot establish an end-to-end runtime sequence.", [ref])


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
def chat_with_codebase(payload: ChatQueryRequest, owner: str = Depends(current_user)):
    """
    RAG-powered conversational endpoint for codebase queries.
    Retrieves relevant code chunks and synthesizes an architectural explanation.
    """
    repo_id = payload.repo_id
    if REPO_CACHE.get(repo_id, {}).get("owner") != owner:
        raise HTTPException(status_code=404, detail="Repository not found. Please ingest the repository first.")

    repo_data = REPO_CACHE[repo_id]
    retrieved_chunks = []
    if is_greeting(payload.query):
        result = llm_service.answer_query(payload.query, [], repo_data["repo_name"], repo_data["modules"])
    elif re.fullmatch(r"\s*(?:(?:explain|describe|show|give me|what is)\s+)?(?:an? |the )?(?:overall )?"
                      r"(?:(?:project|repository|repo|system) )?(?:overview|architecture)(?: of (?:this|the) (?:repository|project|repo|codebase))?[.?!\s]*",
                      payload.query, re.IGNORECASE):
        result = overview_answer(repo_data)
    elif re.search(r"\b(?:trace|execution flow|request lifecycle|call sequence)\b", payload.query, re.IGNORECASE):
        result = trace_answer(payload.query, repo_data)
    else:
        retrieved_chunks = get_or_create_vector_store(repo_id).search(payload.query, top_k=7)
        result = llm_service.answer_query(payload.query, retrieved_chunks, repo_data["repo_name"], repo_data["modules"])

    return {
        "repo_id": repo_id,
        "query": payload.query,
        "answer": result["answer"],
        "citations": result["citations"],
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


@router.post("/explain-flow")
def explain_codebase_flow(payload: FlowExplanationRequest, owner: str = Depends(current_user)):
    """
    Find a source-backed call site for the requested topic.
    """
    repo_id = payload.repo_id
    if REPO_CACHE.get(repo_id, {}).get("owner") != owner:
        raise HTTPException(status_code=404, detail="Repository not found.")

    repo_data = REPO_CACHE[repo_id]
    result = trace_answer(payload.topic, repo_data)

    return {
        "repo_id": repo_id,
        "topic": payload.topic,
        "flow_explanation": result["answer"],
        "citations": result["citations"],
        "provider": result.get("provider", llm_service.active_provider),
    }
