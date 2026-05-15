"""
AI Detector — Python Microservice v2.0
========================================
FastAPI service — runs on Railway, called by Next.js on Vercel.

Endpoints:
  GET  /              → service info
  GET  /health        → health check
  POST /analyze       → full pipeline (triggered by Next.js)
  POST /analyze/upload → direct upload for local testing
  GET  /analyze/status/{id} → poll job status
"""

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from detector.ai_detector import load_model
from detector.plagiarism_detector import load_embedding_model
from routes.analysis import router as analysis_router

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load both ML models once at startup — keeps inference fast."""
    print("=" * 50)
    print("Starting AI Detector microservice v2.0...")
    load_model()
    load_embedding_model()
    print("All models loaded. Ready.")
    print("=" * 50)
    yield
    print("Shutting down...")


app = FastAPI(
    title="AI Detector Microservice",
    description="Detects AI-generated content and plagiarism in documents. "
                "Upload at /analyze/upload or trigger via /analyze from Next.js.",
    version="2.0.0",
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────────────────────
ALLOWED_ORIGINS = [
    "http://localhost:3000",
    os.getenv("NEXT_PUBLIC_APP_URL", ""),
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o for o in ALLOWED_ORIGINS if o],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(analysis_router)


@app.get("/")
async def root():
    return {
        "service": "AI Detector Microservice",
        "version": "2.0.0",
        "docs": "/docs",
        "health": "/health",
        "test_upload": "POST /analyze/upload",
    }


@app.get("/health")
async def health():
    from detector.ai_detector import _model
    from detector.plagiarism_detector import _embed_model
    from detector.web_plagiarism import SERP_API_KEY

    return {
        "status": "ok",
        "gpt2_loaded": _model is not None,
        "embeddings_loaded": _embed_model is not None,
        "serp_api_enabled": bool(SERP_API_KEY),
        "version": "2.0.0",
    }
