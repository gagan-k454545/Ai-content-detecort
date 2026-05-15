import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!params.id)
    return NextResponse.json({ error: "Report ID required." }, { status: 400 });

  const { data: report, error } = await supabase
    .from("reports").select("*").eq("id", params.id).single();

  if (error || !report)
    return NextResponse.json({ error: "Report not found." }, { status: 404 });

  const parse = (v: unknown) => {
    if (!v) return [];
    if (Array.isArray(v)) return v;
    try { return JSON.parse(v as string); } catch { return []; }
  };

  return NextResponse.json({
    id: report.id,
    filename: report.filename,
    status: report.status,
    file_size: report.file_size ?? null,
    word_count: report.word_count ?? null,
    ai_score: report.ai_score ?? null,
    ai_label: report.ai_label ?? null,
    plagiarism_score: report.plagiarism_score ?? null,
    plagiarism_label: report.plagiarism_label ?? null,
    internal_repetition_score: report.internal_repetition_score ?? null,
    paragraph_results: parse(report.paragraph_results),
    matched_sentences: parse(report.matched_sentences),
    web_matches: parse(report.web_matches),
    error_message: report.error_message ?? null,
    created_at: report.created_at,
    updated_at: report.updated_at ?? null,
  });
}
