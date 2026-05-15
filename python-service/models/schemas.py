from pydantic import BaseModel, Field
from typing import Optional


class AnalyzeRequest(BaseModel):
    report_id: str
    file_url: str
    filename: str
    check_plagiarism: bool = True
    check_web: bool = False


class ParagraphResult(BaseModel):
    text_preview: str
    perplexity: float
    perplexity_ai_prob: float
    burstiness_ai_prob: float
    stylometric_ai_prob: float
    entropy_ai_prob: float = 0.0
    repetition_ai_prob: float = 0.0
    ai_probability: float
    ai_score_percent: float
    label: str


class MatchedSentence(BaseModel):
    sentence: str
    similarity: float
    matched_in_file: str
    matched_sentence: str
    source_doc_id: str


class WebMatch(BaseModel):
    sentence: str
    url: str
    title: str
    snippet: str
    match_type: str  # "exact" | "near"


class HealthResponse(BaseModel):
    status: str
    gpt2_loaded: bool
    embeddings_loaded: bool
    serp_api_enabled: bool
    version: str = "2.0.0"
