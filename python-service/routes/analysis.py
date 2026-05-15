"""
Analysis Route — Week 2
========================
POST /analyze        → triggered by Next.js after file upload
POST /analyze/upload → direct file upload for local testing
GET  /analyze/status/{report_id} → check job status
"""

import uuid
import os
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Header
from fastapi.responses import JSONResponse

from models.schemas import AnalyzeRequest
from detector.pdf_extractor import extract_text, split_into_paragraphs, split_into_sentences
from detector.ai_detector import analyze_document
from detector.plagiarism_detector import (
    check_against_corpus,
    check_internal_repetition,
    prepare_document_embeddings,
)
from detector.web_plagiarism import check_web_plagiarism
from utils.supabase_client import (
    fetch_file_bytes,
    mark_report_processing,
    mark_report_failed,
    save_analysis_results,
    store_embeddings,
    fetch_corpus_embeddings,
)

API_SECRET_KEY = os.getenv("API_SECRET_KEY", "")

router = APIRouter(prefix="/analyze", tags=["Analysis"])


def _verify_api_key(x_api_key: str = Header(default="")):
    """Reject calls that don't have the shared secret."""
    if API_SECRET_KEY and x_api_key != API_SECRET_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key.")


# ── POST /analyze ─────────────────────────────────────────────────────────────

@router.post("/")
async def analyze_from_supabase(
    request: AnalyzeRequest,
    x_api_key: str = Header(default=""),
):
    """Full pipeline — called by Next.js after file is uploaded to Supabase."""
    _verify_api_key(x_api_key)
    report_id = request.report_id

    try:
        mark_report_processing(report_id)

        # 1. Download file from Supabase Storage
        file_bytes = await fetch_file_bytes(request.file_url)

        # 2. Extract text
        text = extract_text(file_bytes, request.filename)
        if not text or len(text.split()) < 30:
            raise ValueError("Document too short or unreadable. Minimum 30 words required.")

        word_count = len(text.split())
        paragraphs = split_into_paragraphs(text, min_words=20)
        sentences = split_into_sentences(text)

        # 3. AI detection (5-signal ensemble)
        ai_results = analyze_document(paragraphs)

        # 4. Internal corpus plagiarism (pgvector)
        corpus_embeddings, corpus_metadata = fetch_corpus_embeddings(exclude_doc_id=report_id)
        plag_results = check_against_corpus(sentences, corpus_embeddings, corpus_metadata)
        internal_rep = check_internal_repetition(sentences)

        # 5. Web plagiarism (SerpAPI — only if API key set)
        web_results = await check_web_plagiarism(sentences, max_queries=5)

        # 6. Store this document's embeddings for future comparisons
        if sentences:
            records = prepare_document_embeddings(sentences, doc_id=report_id, filename=request.filename)
            store_embeddings(records)

        # 7. Combine plagiarism scores
        combined_plag_score = _combine_plagiarism(
            internal=plag_results["plagiarism_score"],
            web=web_results.get("web_plagiarism_score", 0),
        )
        combined_plag_label = _plagiarism_label(combined_plag_score)

        # 8. Save to Supabase
        save_analysis_results(
            report_id=report_id,
            ai_score=ai_results["overall_ai_score"],
            ai_label=ai_results["overall_label"],
            plagiarism_score=combined_plag_score,
            plagiarism_label=combined_plag_label,
            paragraph_results=ai_results["paragraphs"],
            matched_sentences=plag_results.get("matched_sentences", []),
            web_matches=web_results.get("web_matches", []),
            internal_repetition_score=internal_rep["internal_repetition_score"],
            word_count=word_count,
        )

        return {
            "status": "completed",
            "report_id": report_id,
            "word_count": word_count,
            "ai_score": ai_results["overall_ai_score"],
            "plagiarism_score": combined_plag_score,
        }

    except ValueError as e:
        mark_report_failed(report_id, str(e))
        raise HTTPException(status_code=422, detail=str(e))

    except Exception as e:
        mark_report_failed(report_id, str(e))
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


# ── POST /analyze/upload (testing) ────────────────────────────────────────────

@router.post("/upload")
async def analyze_direct_upload(
    file: UploadFile = File(...),
    check_web: bool = Form(default=False),
):
    """
    Direct file upload for local testing — no Supabase required.
    Try it at http://localhost:8000/docs
    """
    import os as _os
    ext = _os.path.splitext(file.filename or "")[1].lower()
    if ext not in [".pdf", ".txt"]:
        raise HTTPException(status_code=400, detail="Upload PDF or TXT only.")

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="File is empty.")

    try:
        text = extract_text(file_bytes, file.filename or "upload.pdf")
        if not text or len(text.split()) < 20:
            raise HTTPException(status_code=422, detail="Document too short.")

        paragraphs = split_into_paragraphs(text, min_words=20)
        sentences = split_into_sentences(text)
        ai_results = analyze_document(paragraphs)

        web_results = {}
        if check_web:
            web_results = await check_web_plagiarism(sentences, max_queries=3)

        return JSONResponse({
            "filename": file.filename,
            "word_count": len(text.split()),
            "ai_detection": {
                "overall_ai_score": ai_results["overall_ai_score"],
                "overall_label": ai_results["overall_label"],
                "paragraph_count": ai_results["paragraph_count"],
                "high_ai_paragraphs": ai_results["high_ai_paragraphs"],
                "paragraphs": ai_results["paragraphs"][:5],  # preview only
            },
            "web_plagiarism": web_results if check_web else {"message": "Pass check_web=true to enable"},
            "note": "Direct upload mode — not saved to database.",
        })

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── GET /analyze/status/{report_id} ───────────────────────────────────────────

@router.get("/status/{report_id}")
async def get_status(report_id: str, x_api_key: str = Header(default="")):
    """Check current processing status of a report."""
    _verify_api_key(x_api_key)
    from utils.supabase_client import get_client
    client = get_client()
    result = client.table("reports").select("id, status, error_message").eq("id", report_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Report not found.")
    return result.data


# ── Helpers ───────────────────────────────────────────────────────────────────

def _combine_plagiarism(internal: float, web: float) -> float:
    """Combine internal corpus score and web score into one number."""
    if web == 0:
        return internal
    # Internal is more reliable; web supplements
    return round(min(100.0, internal * 0.7 + web * 0.3), 1)


def _plagiarism_label(score: float) -> str:
    if score >= 50: return "High Plagiarism"
    if score >= 25: return "Moderate Plagiarism"
    if score >= 10: return "Low Plagiarism"
    return "Original"
