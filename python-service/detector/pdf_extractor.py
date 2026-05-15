"""
PDF / DOCX / TXT text extraction module.
Uses PyMuPDF (fitz) for PDF — fastest and most accurate open-source option.
"""

import fitz  # PyMuPDF
import re
from pathlib import Path


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract clean text from PDF bytes."""
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    pages_text = []

    for page in doc:
        text = page.get_text("text")
        text = _clean_text(text)
        if text.strip():
            pages_text.append(text)

    doc.close()
    return "\n\n".join(pages_text)


def extract_text_from_txt(file_bytes: bytes) -> str:
    """Extract text from plain text file."""
    try:
        return _clean_text(file_bytes.decode("utf-8"))
    except UnicodeDecodeError:
        return _clean_text(file_bytes.decode("latin-1"))


def extract_text(file_bytes: bytes, filename: str) -> str:
    """
    Route to the correct extractor based on file extension.
    Returns clean plain text string.
    """
    ext = Path(filename).suffix.lower()

    if ext == ".pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext == ".txt":
        return extract_text_from_txt(file_bytes)
    else:
        raise ValueError(f"Unsupported file type: {ext}. Supported: .pdf, .txt")


def split_into_paragraphs(text: str, min_words: int = 20) -> list[str]:
    """
    Split extracted text into meaningful paragraphs.
    Filters out very short ones (headings, page numbers, etc.)
    """
    raw_paragraphs = re.split(r"\n{2,}", text)
    paragraphs = []

    for para in raw_paragraphs:
        para = para.strip()
        word_count = len(para.split())
        if word_count >= min_words:
            paragraphs.append(para)

    return paragraphs


def split_into_sentences(text: str) -> list[str]:
    """Split text into individual sentences."""
    # Basic sentence splitter — handles most academic text well
    sentences = re.split(r"(?<=[.!?])\s+", text)
    return [s.strip() for s in sentences if len(s.strip()) > 10]


def _clean_text(text: str) -> str:
    """Remove noise from extracted text."""
    # Remove excessive whitespace
    text = re.sub(r"[ \t]+", " ", text)
    # Normalize newlines
    text = re.sub(r"\n{3,}", "\n\n", text)
    # Remove form feed chars
    text = text.replace("\f", "\n\n")
    return text.strip()
