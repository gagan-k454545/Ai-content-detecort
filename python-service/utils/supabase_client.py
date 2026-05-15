"""
Supabase client for the Python microservice.
Uses service role key — full DB access, bypasses RLS.
"""

import os
import json
import httpx
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_KEY = os.environ["SUPABASE_SERVICE_KEY"]
STORAGE_BUCKET = os.getenv("STORAGE_BUCKET", "documents")

_client: Client | None = None


def get_client() -> Client:
    global _client
    if _client is None:
        _client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    return _client


# ── File fetching ─────────────────────────────────────────────────────────────

async def fetch_file_bytes(file_path: str) -> bytes:
    """Download file from Supabase Storage, return raw bytes."""
    client = get_client()
    signed = client.storage.from_(STORAGE_BUCKET).create_signed_url(file_path, expires_in=120)
    url = signed.get("signedURL") or signed.get("signedUrl") or signed["data"]["signedUrl"]

    async with httpx.AsyncClient(timeout=30.0) as http:
        resp = await http.get(url)
        resp.raise_for_status()
        return resp.content


# ── Report updates ────────────────────────────────────────────────────────────

def _update(report_id: str, data: dict):
    get_client().table("reports").update(data).eq("id", report_id).execute()


def mark_report_processing(report_id: str):
    _update(report_id, {"status": "processing"})


def mark_report_failed(report_id: str, error: str):
    _update(report_id, {"status": "failed", "error_message": error[:500]})


def save_analysis_results(
    report_id: str,
    ai_score: float,
    ai_label: str,
    plagiarism_score: float,
    plagiarism_label: str,
    paragraph_results: list[dict],
    matched_sentences: list[dict],
    web_matches: list[dict] | None = None,
    internal_repetition_score: float = 0.0,
    word_count: int = 0,
):
    _update(report_id, {
        "status": "completed",
        "ai_score": round(ai_score, 2),
        "ai_label": ai_label,
        "plagiarism_score": round(plagiarism_score, 2),
        "plagiarism_label": plagiarism_label,
        "paragraph_results": json.dumps(paragraph_results),
        "matched_sentences": json.dumps(matched_sentences),
        "web_matches": json.dumps(web_matches or []),
        "internal_repetition_score": round(internal_repetition_score, 2),
        "word_count": word_count,
    })


# ── pgvector corpus ───────────────────────────────────────────────────────────

def store_embeddings(records: list[dict]):
    """Batch insert sentence embeddings."""
    if not records:
        return
    get_client().table("document_embeddings").insert(records).execute()


def fetch_corpus_embeddings(exclude_doc_id: str) -> tuple[list[list[float]], list[dict]]:
    """
    Fetch all sentence embeddings except from the current document.
    For large corpora (>5k docs) switch to the match_sentences() SQL function instead.
    """
    result = (
        get_client()
        .table("document_embeddings")
        .select("embedding, doc_id, filename, sentence")
        .neq("doc_id", exclude_doc_id)
        .limit(15000)
        .execute()
    )

    embeddings, metadata = [], []
    for row in result.data or []:
        embeddings.append(row["embedding"])
        metadata.append({
            "doc_id": row["doc_id"],
            "filename": row["filename"],
            "sentence": row["sentence"],
        })

    return embeddings, metadata
