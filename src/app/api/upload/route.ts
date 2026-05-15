import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL ?? "http://localhost:8000";
const API_SECRET_KEY = process.env.API_SECRET_KEY ?? "";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    let formData: FormData;
    try { formData = await req.formData(); }
    catch { return NextResponse.json({ error: "Invalid form data." }, { status: 400 }); }

    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No file provided." }, { status: 400 });

    const fileName = file.name ?? "";
    const ext = "." + (fileName.split(".").pop() ?? "").toLowerCase();
    if (![".pdf", ".txt"].includes(ext))
      return NextResponse.json({ error: "Unsupported file type. Please upload PDF or TXT." }, { status: 400 });

    if (file.size > 10 * 1024 * 1024)
      return NextResponse.json({ error: "File too large. Max 10 MB." }, { status: 400 });

    if (file.size === 0)
      return NextResponse.json({ error: "File is empty." }, { status: 400 });

    let fileBytes: ArrayBuffer;
    try { fileBytes = await file.arrayBuffer(); }
    catch { return NextResponse.json({ error: "Failed to read file." }, { status: 500 }); }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${Date.now()}-${safeFileName}`;

    const { data: storageData, error: storageError } = await supabase.storage
      .from("documents")
      .upload(storagePath, fileBytes, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (storageError || !storageData) {
      console.error("[upload] Storage error:", storageError);
      return NextResponse.json({ error: "File storage failed. Check your Supabase bucket." }, { status: 500 });
    }

    const { data: report, error: dbError } = await supabase
      .from("reports")
      .insert([{
        filename: fileName,
        file_url: storageData.path,
        file_size: file.size,
        status: "pending",
        ai_score: null,
        ai_label: null,
        plagiarism_score: null,
        plagiarism_label: null,
      }])
      .select()
      .single();

    if (dbError || !report) {
      console.error("[upload] DB insert failed:", dbError);
      await supabase.storage.from("documents").remove([storageData.path]);
      return NextResponse.json({ error: "Database insert failed. Check your Supabase schema." }, { status: 500 });
    }

    // Fire and forget — do NOT await
    triggerAnalysis({ reportId: report.id, storagePath: storageData.path, filename: fileName })
      .catch(err => console.error("[upload] Analysis trigger failed:", err));

    return NextResponse.json({
      success: true,
      reportId: report.id,
      filename: fileName,
      status: "pending",
      message: "File uploaded. Analysis started.",
    });

  } catch (err: any) {
    console.error("[upload] Unexpected error:", err);
    return NextResponse.json({ error: "Unexpected server error. Please try again." }, { status: 500 });
  }
}

async function triggerAnalysis(payload: { reportId: string; storagePath: string; filename: string }) {
  const res = await fetch(`${PYTHON_SERVICE_URL}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": API_SECRET_KEY },
    body: JSON.stringify({ report_id: payload.reportId, file_url: payload.storagePath, filename: payload.filename, check_plagiarism: true }),
  });

  if (!res.ok) {
    await supabase.from("reports").update({ status: "failed", error_message: `Analysis service error: ${res.status}` }).eq("id", payload.reportId);
    throw new Error(`Python service ${res.status}`);
  }
}
