"""
Web Plagiarism Checker — Week 2
=================================
Checks suspicious sentences against the live web using SerpAPI.

Flow:
  1. Score each sentence with embedding similarity (fast, free)
  2. Pick the most "suspicious" sentences (stylistically AI-like)
  3. Send those sentences to SerpAPI / Google
  4. Parse results → find exact/near matches
  5. Return matched URLs + similarity

Cost control:
  - Only checks top N sentences (default 5) per document
  - Caches results to avoid duplicate API calls
  - Gracefully disabled when SERP_API_KEY is not set
"""

import os
import re
import hashlib
import httpx
from typing import Optional

SERP_API_KEY: str = os.getenv("SERP_API_KEY", "")
SERP_API_URL = "https://serpapi.com/search"

# Simple in-memory cache so repeated uploads of same text don't burn quota
_cache: dict[str, list[dict]] = {}


# ── Main entry point ──────────────────────────────────────────────────────────

async def check_web_plagiarism(
    sentences: list[str],
    max_queries: int = 5,
) -> dict:
    """
    Check up to max_queries sentences against the web.

    Returns:
    {
      "web_plagiarism_score": 0–100,
      "checked_sentences": int,
      "web_matches": [ { sentence, url, title, snippet, match_type } ]
      "api_enabled": bool
    }
    """
    if not SERP_API_KEY:
        return {
            "web_plagiarism_score": 0.0,
            "checked_sentences": 0,
            "web_matches": [],
            "api_enabled": False,
            "message": "Set SERP_API_KEY in .env to enable web plagiarism checking.",
        }

    # Filter: only sentences long enough to be meaningful (10+ words)
    candidates = [s for s in sentences if len(s.split()) >= 10]
    if not candidates:
        return {"web_plagiarism_score": 0.0, "checked_sentences": 0,
                "web_matches": [], "api_enabled": True}

    # Pick the most "interesting" sentences to check (longest = most unique content)
    candidates = sorted(candidates, key=lambda s: len(s.split()), reverse=True)
    to_check = candidates[:max_queries]

    matches = []
    for sentence in to_check:
        results = await _search_sentence(sentence)
        matches.extend(results)

    # Deduplicate by URL
    seen_urls: set[str] = set()
    unique_matches = []
    for m in matches:
        if m["url"] not in seen_urls:
            seen_urls.add(m["url"])
            unique_matches.append(m)

    matched_count = len([m for m in unique_matches if m["match_type"] == "exact"])
    web_score = min(100.0, (matched_count / max(len(to_check), 1)) * 100)

    return {
        "web_plagiarism_score": round(web_score, 1),
        "checked_sentences": len(to_check),
        "web_matches": unique_matches[:20],  # cap response size
        "api_enabled": True,
        "label": _label(web_score),
    }


async def _search_sentence(sentence: str) -> list[dict]:
    """Query SerpAPI for a sentence. Returns list of match dicts."""
    # Cache key
    cache_key = hashlib.md5(sentence.encode()).hexdigest()
    if cache_key in _cache:
        return _cache[cache_key]

    # Wrap in quotes for exact match search
    query = f'"{_truncate_for_search(sentence)}"'

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(SERP_API_URL, params={
                "q": query,
                "api_key": SERP_API_KEY,
                "num": 5,
                "hl": "en",
            })

        if resp.status_code != 200:
            return []

        data = resp.json()
        results = []

        for item in data.get("organic_results", []):
            snippet = item.get("snippet", "")
            title = item.get("title", "")
            url = item.get("link", "")

            if not url:
                continue

            match_type = _classify_match(sentence, snippet)
            if match_type:
                results.append({
                    "sentence": sentence,
                    "url": url,
                    "title": title,
                    "snippet": snippet[:300],
                    "match_type": match_type,
                })

        _cache[cache_key] = results
        return results

    except Exception as e:
        print(f"[web_plagiarism] SerpAPI error: {e}")
        return []


def _truncate_for_search(sentence: str, max_words: int = 10) -> str:
    """Take the most distinctive part of a sentence for the search query."""
    words = sentence.split()
    # Skip first 2 words (often "The", "In", etc.) and take the middle chunk
    start = min(2, len(words) // 4)
    chunk = words[start:start + max_words]
    return " ".join(chunk)


def _classify_match(sentence: str, snippet: str) -> Optional[str]:
    """
    Determine if the snippet is an exact, near, or no match.
    Returns "exact", "near", or None.
    """
    if not snippet:
        return None

    sentence_lower = sentence.lower()
    snippet_lower = snippet.lower()

    # Check for exact 6-word sequence match
    words = sentence_lower.split()
    for i in range(len(words) - 5):
        phrase = " ".join(words[i:i+6])
        if phrase in snippet_lower:
            return "exact"

    # Check for near match (4-word sequence)
    for i in range(len(words) - 3):
        phrase = " ".join(words[i:i+4])
        if phrase in snippet_lower:
            return "near"

    return None


def _label(score: float) -> str:
    if score >= 50: return "High Web Plagiarism"
    if score >= 25: return "Moderate Web Plagiarism"
    if score >= 10: return "Low Web Plagiarism"
    return "Original"
