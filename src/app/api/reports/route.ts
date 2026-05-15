import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  const { data, error } = await supabase
    .from("reports")
    .select("id, filename, status, ai_score, ai_label, plagiarism_score, plagiarism_label, created_at, file_size")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[reports] fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch reports." }, { status: 500 });
  }

  return NextResponse.json({ reports: data ?? [] });
}
