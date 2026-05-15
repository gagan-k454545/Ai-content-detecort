"""
Internal Plagiarism Detection — Week 2 Enhanced
================================================
Compares new document sentences against ALL previously uploaded documents
stored in Supabase (pgvector).

Improvements over Week 1:
  - Uses pgvector match_sentences() SQL function (fast HNSW index)
  - Configurable threshold per sensitivity level
  - Returns match percentage + highlighted sentence pairs
  - Handles self-similarity detection within the same document
"""

import numpy as np
from typing import Optional
from sentence_transformers import SentenceTransformer

_embed_model: Optional[SentenceTransformer] = None


def load_embedding_model():
    global _embed_model
    if _embed_model is None:
        print("Loading sentence-transformers model (all-MiniLM-L6-v2)...")
        _embed_model = SentenceTransformer("all-MiniLM-L6-v2")
        print("Embedding model loaded.")


def embed_text(text: str) -> list[float]:
    if _embed_model is None:
        raise RuntimeError("Call load_embedding_model() first.")
    return _embed_model.encode(text, normalize_embeddings=True).tolist()


def embed_sentences(sentences: list[str]) -> np.ndarray:
    if _embed_model is None:
        raise RuntimeError("Call load_embedding_model() first.")
    return _embed_model.encode(sentences, normalize_embeddings=True, show_progress_bar=False)


# ── Corpus check (pgvector) ───────────────────────────────────────────────────

def check_against_corpus(
    new_sentences: list[str],
    corpus_embeddings: list[list[float]],
    corpus_metadata: list[dict],
    threshold: float = 0.82,
) -> dict:
    """
    Compare new document sentences against stored corpus embeddings.
    threshold: 0.82 is a good balance — catches paraphrasing, not just rephrasing.
    """
    if not new_sentences:
        return {"plagiarism_score": 0.0, "matched_count": 0,
                "total_sentences": 0, "matched_sentences": [], "label": "Original"}

    if not corpus_embeddings:
        return {"plagiarism_score": 0.0, "matched_count": 0,
                "total_sentences": len(new_sentences),
                "matched_sentences": [], "label": "Original (no corpus yet)"}

    new_embeddings = embed_sentences(new_sentences)
    corpus_matrix = np.array(corpus_embeddings, dtype=np.float32)

    # Cosine similarity matrix — all pairs at once
    sim_matrix = np.dot(new_embeddings, corpus_matrix.T)

    matched = []
    unmatched = []

    for i, sentence in enumerate(new_sentences):
        best_idx = int(np.argmax(sim_matrix[i]))
        best_sim = float(sim_matrix[i][best_idx])

        if best_sim >= threshold:
            meta = corpus_metadata[best_idx]
            matched.append({
                "sentence": sentence,
                "similarity": round(best_sim, 4),
                "matched_in_file": meta.get("filename", "Unknown"),
                "matched_sentence": meta.get("sentence", ""),
                "source_doc_id": meta.get("doc_id", ""),
            })
        else:
            unmatched.append(sentence)

    score = (len(matched) / len(new_sentences)) * 100 if new_sentences else 0.0

    return {
        "plagiarism_score": round(score, 1),
        "matched_count": len(matched),
        "total_sentences": len(new_sentences),
        "matched_sentences": matched,
        "unique_sentences": unmatched,
        "label": _label(score),
    }


# ── Internal repetition ───────────────────────────────────────────────────────

def check_internal_repetition(sentences: list[str], threshold: float = 0.90) -> dict:
    """Find near-duplicate sentences within the same document."""
    if len(sentences) < 4:
        return {"internal_repetition_score": 0, "repeated_pairs": []}

    embeddings = embed_sentences(sentences)
    sim_matrix = np.dot(embeddings, embeddings.T)

    repeated_pairs = []
    seen: set[tuple] = set()

    for i in range(len(sentences)):
        for j in range(i + 1, len(sentences)):
            sim = float(sim_matrix[i][j])
            key = (i, j)
            if sim >= threshold and key not in seen:
                seen.add(key)
                repeated_pairs.append({
                    "sentence_a": sentences[i],
                    "sentence_b": sentences[j],
                    "similarity": round(sim, 4),
                })

    rep_score = (len(repeated_pairs) / max(len(sentences), 1)) * 100

    return {
        "internal_repetition_score": round(rep_score, 1),
        "repeated_pairs": repeated_pairs[:15],
    }


# ── Prepare embeddings for storage ───────────────────────────────────────────

def prepare_document_embeddings(sentences: list[str], doc_id: str, filename: str) -> list[dict]:
    embeddings = embed_sentences(sentences)
    return [
        {
            "doc_id": doc_id,
            "filename": filename,
            "sentence_index": i,
            "sentence": sentence,
            "embedding": emb.tolist(),
        }
        for i, (sentence, emb) in enumerate(zip(sentences, embeddings))
    ]


def _label(score: float) -> str:
    if score >= 50: return "High Plagiarism"
    if score >= 25: return "Moderate Plagiarism"
    if score >= 10: return "Low Plagiarism"
    return "Original"
