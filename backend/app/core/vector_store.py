import math
import re
from pathlib import PurePosixPath
from app.core.evidence import is_license, query_terms, tokens
from typing import List, Dict, Any, Optional
import numpy as np


# Transparent, local concept dimensions complement literal TF-IDF matches.
CONCEPTS = [set(row.split()) for row in (
    "signin login signinwithpassword authentication authenticate credentials auth password oauth jwt",
    "signup register registration createuser signupwithemail",
    "recovery recover reset resetpassword forgot forgotten resetpasswordforemail",
    "permissions permission authorization authorize policy policies roles rls",
    "database persistence storage sqlite postgres sql insert save upsert persist db",
    "retrieval vector embedding embeddings search similarity bm25 ranking rrf",
    "fetch http network requests request axios response endpoint api",
    "failure exception error catch except traceback errors",
    "logout signout revoke invalidate",
    "parser parse parsing ast syntax tree",
    "graph diagram architecture mermaid dependencies",
    "timer focus elapsed countdown pause duration",
    "cache caching memoize lru cached",
)]


def concepts(words):
    words = set(words)
    return np.array([math.log1p(len(group & words)) for group in CONCEPTS], dtype=np.float32)


class CodeVectorStore:
    """
    High-Performance Hybrid Search Vector & Lexical Store for codebases.
    Uses Reciprocal Rank Fusion (RRF) between TF-IDF Subword Vectors and BM25 Keyword Retrieval.
    Local lexical and domain-concept vectors require no model downloads.
    """

    def __init__(self, repo_id: str):
        self.repo_id = repo_id
        self.chunks: List[Dict[str, Any]] = []
        self.chunk_embeddings: Optional[np.ndarray] = None
        self.vocab: Dict[str, int] = {}
        self.idf: Dict[str, float] = {}
        self.doc_term_freqs: List[Dict[str, int]] = []
        self.doc_lengths: List[int] = []
        self.avg_doc_length: float = 0.0

    def index_chunks(self, chunks: List[Dict[str, Any]]):
        """Indexes code chunks in sub-second time using sparse vector representation."""
        self.chunks = chunks
        num_docs = len(chunks)
        if num_docs == 0:
            return

        # 1. Build Lexical BM25 Index
        self.doc_term_freqs = []
        self.doc_lengths = []
        doc_freqs: Dict[str, int] = {}

        for chunk in chunks:
            searchable_text = f"{chunk['file_path']} {chunk['file_path']} {chunk.get('symbol', '')}\n{chunk['content']}"
            doc_tokens = tokens(searchable_text)
            self.doc_lengths.append(len(doc_tokens))

            tf: Dict[str, int] = {}
            for t in doc_tokens:
                tf[t] = tf.get(t, 0) + 1
            self.doc_term_freqs.append(tf)

            for t in tf.keys():
                doc_freqs[t] = doc_freqs.get(t, 0) + 1

        self.avg_doc_length = sum(self.doc_lengths) / max(1, num_docs)

        # Compute IDF
        self.idf = {}
        for term, df in doc_freqs.items():
            self.idf[term] = math.log((num_docs - df + 0.5) / (df + 0.5) + 1.0)

        # 2. Build Sparse Feature Matrix
        top_terms = sorted(self.idf.items(), key=lambda x: x[1], reverse=True)[:1500]
        self.vocab = {term: idx for idx, (term, _) in enumerate(top_terms)}
        dim = max(1, len(self.vocab))

        matrix = np.zeros((len(chunks), dim), dtype=np.float32)
        for i, tf in enumerate(self.doc_term_freqs):
            for term, count in tf.items():
                if term in self.vocab:
                    col = self.vocab[term]
                    matrix[i, col] = count * self.idf.get(term, 1.0)

        norms = np.linalg.norm(matrix, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        self.chunk_embeddings = matrix / norms
        axes = np.stack([concepts(tf) for tf in self.doc_term_freqs])
        self.semantic = axes / np.maximum(np.linalg.norm(axes, axis=1, keepdims=True), 1e-9)

    def _bm25_search(self, query: str, top_k: int = 15) -> List[tuple]:
        """Calculates BM25 scores for query."""
        query_tokens = tokens(query)
        if not query_tokens:
            return []

        scores = []
        k1 = 1.5
        b = 0.75

        for idx, (tf, doc_len) in enumerate(zip(self.doc_term_freqs, self.doc_lengths)):
            score = 0.0
            for qt in query_tokens:
                if qt in tf:
                    term_freq = tf[qt]
                    idf_val = self.idf.get(qt, 0.0)
                    numerator = term_freq * (k1 + 1)
                    denominator = term_freq + k1 * (1 - b + b * (doc_len / max(1.0, self.avg_doc_length)))
                    score += idf_val * (numerator / max(0.001, denominator))
            if score > 0:
                scores.append((idx, score))

        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:top_k]

    def _dense_search(self, query: str, top_k: int = 15) -> List[tuple]:
        """Fast cosine similarity search on normalized sparse vectors."""
        if self.chunk_embeddings is None or len(self.chunks) == 0:
            return []

        query_tokens = tokens(query)
        if not query_tokens:
            return []

        dim = max(1, len(self.vocab))
        query_vec = np.zeros(dim, dtype=np.float32)
        for t in query_tokens:
            if t in self.vocab:
                query_vec[self.vocab[t]] += self.idf.get(t, 1.0)
        
        q_norm = np.linalg.norm(query_vec)
        if q_norm > 0:
            query_vec = query_vec / q_norm

        similarities = np.dot(self.chunk_embeddings, query_vec)
        axis = concepts(query_tokens)
        if axis.any():
            similarities += 0.25 * (self.semantic @ (axis / np.linalg.norm(axis)))
        top_indices = np.argsort(similarities)[::-1][:top_k]
        return [(int(idx), float(similarities[idx])) for idx in top_indices if similarities[idx] > 0]

    def search(self, query: str, top_k: int = 8) -> List[Dict[str, Any]]:
        """
        Performs hybrid retrieval using Reciprocal Rank Fusion (RRF).
        """
        if not self.chunks or not query or not query.strip():
            return []

        safe_top_k = max(1, top_k)
        terms = query_terms(query)
        if not terms:
            return []
        ranked_query = " ".join(sorted(terms))
        bm25_results = self._bm25_search(ranked_query, top_k=len(self.chunks))
        dense_results = self._dense_search(ranked_query, top_k=len(self.chunks))

        rrf_scores: Dict[int, float] = {}

        for rank, (doc_idx, _) in enumerate(bm25_results):
            rrf_scores[doc_idx] = rrf_scores.get(doc_idx, 0.0) + (1.0 / (60.0 + rank + 1.0))

        for rank, (doc_idx, _) in enumerate(dense_results):
            rrf_scores[doc_idx] = rrf_scores.get(doc_idx, 0.0) + (1.0 / (60.0 + rank + 1.0))

        legal_query = bool(terms & {"license", "licence", "licensing", "copyright", "copying", "notice", "licensed"})
        mentions = {word.rstrip(".") for word in re.findall(r"[\w./-]+", query.lower())}
        named_paths = {c["file_path"] for c in self.chunks
                       if c["file_path"].lower() in mentions or PurePosixPath(c["file_path"]).name.lower() in mentions}
        support = {"tests", "test", "spec", "fixture", "fixtures", "docs", "examples", "verification"}
        for idx in list(rrf_scores):
            path = self.chunks[idx]["file_path"]
            if (is_license(path) and not legal_query) or (named_paths and path not in named_paths):
                del rrf_scores[idx]
                continue
            # Prefer a match in a filename or declared symbol over incidental prose.
            labels = set(tokens(path + " " + self.chunks[idx].get("symbol", "")))
            rrf_scores[idx] *= 1 + 0.5 * len(labels & terms)
            if not named_paths and not terms & support and support & set(tokens(path)):
                rrf_scores[idx] *= 0.35
            if is_license(path) and legal_query:
                rrf_scores[idx] *= 2
        sorted_docs = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)

        results = []
        seen = {}
        for doc_idx, score in sorted_docs:
            chunk = self.chunks[doc_idx]
            if len(results) >= safe_top_k:
                break
            spans = seen.setdefault(chunk["file_path"], [])
            start, end = chunk["start_line"], chunk["end_line"]
            # Suppress shifted windows with >=80% interval intersection over union.
            if any(min(end, b) - max(start, a) + 1 >= 0.8 * (max(end, b) - min(start, a) + 1)
                   for a, b in spans):
                continue
            spans.append((start, end))
            results.append({
                **chunk,
                "relevance_score": round(score, 4),
            })

        return results


# In-memory registry of active repo vector stores with bounded size for serverless
VECTOR_STORES: Dict[str, CodeVectorStore] = {}
MAX_CACHED_STORES = 25


def get_or_create_vector_store(repo_id: str) -> CodeVectorStore:
    global VECTOR_STORES
    if repo_id not in VECTOR_STORES:
        if len(VECTOR_STORES) >= MAX_CACHED_STORES:
            # Pop oldest entry to prevent memory exhaustion in serverless containers
            oldest_key = next(iter(VECTOR_STORES))
            del VECTOR_STORES[oldest_key]
        VECTOR_STORES[repo_id] = CodeVectorStore(repo_id)
    return VECTOR_STORES[repo_id]
