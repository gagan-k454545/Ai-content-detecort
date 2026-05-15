export interface ParagraphResult {
  text_preview: string;
  ai_score_percent: number;
  label: string;
  perplexity: number;
  perplexity_ai_prob: number;
  burstiness_ai_prob: number;
  stylometric_ai_prob: number;
  entropy_ai_prob: number;
  repetition_ai_prob: number;
}

export interface MatchedSentence {
  sentence: string;
  similarity: number;
  matched_in_file: string;
  matched_sentence: string;
  source_doc_id: string;
}

export interface WebMatch {
  sentence: string;
  url: string;
  title: string;
  snippet: string;
  match_type: "exact" | "near";
}

export interface Report {
  id: string;
  filename: string;
  status: "pending" | "processing" | "completed" | "failed";
  word_count: number | null;
  ai_score: number | null;
  ai_label: string | null;
  plagiarism_score: number | null;
  plagiarism_label: string | null;
  internal_repetition_score: number | null;
  paragraph_results: ParagraphResult[];
  matched_sentences: MatchedSentence[];
  web_matches: WebMatch[];
  error_message: string | null;
  created_at: string;
  file_size: number | null;
}

export interface ReportSummary {
  id: string;
  filename: string;
  status: string;
  ai_score: number | null;
  ai_label: string | null;
  plagiarism_score: number | null;
  plagiarism_label: string | null;
  word_count: number | null;
  created_at: string;
  file_size: number | null;
}
