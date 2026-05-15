"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileText, AlertCircle, CheckCircle, Loader2, X } from "lucide-react";

type UploadState = "idle" | "uploading" | "analyzing" | "done" | "error";

const STEPS = [
  "Extracting text from document",
  "Running AI detection model",
  "Computing perplexity scores",
  "Checking plagiarism database",
  "Generating final report",
];

export default function FileUpload() {
  const router = useRouter();
  const [state, setState] = useState<UploadState>("idle");
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [stepIndex, setStepIndex] = useState(0);

  const onDrop = useCallback((accepted: File[], rejected: any[]) => {
    if (rejected.length > 0) {
      setError("Invalid file. Upload a PDF or TXT file under 10 MB.");
      setState("error");
      return;
    }
    setFile(accepted[0]);
    setState("idle");
    setError("");
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"], "text/plain": [".txt"] },
    maxSize: 10 * 1024 * 1024,
    maxFiles: 1,
  });

  const handleUpload = async () => {
    if (!file) return;
    setState("uploading");
    setProgress(0);
    setError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      // Animate progress bar during upload
      const progressTimer = setInterval(() => {
        setProgress((p) => (p < 85 ? p + 12 : p));
      }, 200);

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      clearInterval(progressTimer);
      setProgress(100);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Upload failed (${res.status})`);
      }

      const data = await res.json();
      if (!data.reportId) throw new Error("No report ID returned from server.");

      setState("analyzing");
      setStepIndex(0);
      startStepAnimation();

      await pollForResults(data.reportId);

    } catch (e: any) {
      setError(e.message ?? "Upload failed. Please try again.");
      setState("error");
    }
  };

  const startStepAnimation = () => {
    let i = 0;
    const iv = setInterval(() => {
      i++;
      if (i >= STEPS.length) { clearInterval(iv); return; }
      setStepIndex(i);
    }, 9000); // advance step every 9s (total ~45s)
  };

  const pollForResults = async (reportId: string) => {
    const MAX_POLLS = 60; // 60 × 3s = 3 minutes
    for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
      await sleep(3000);
      try {
        const res = await fetch(`/api/reports/${reportId}`);
        if (!res.ok) continue;
        const data = await res.json();

        if (data.status === "completed") {
          setState("done");
          await sleep(600); // brief success flash
          router.push(`/report/${reportId}`);
          return;
        }

        if (data.status === "failed") {
          throw new Error(data.error_message ?? "Analysis failed on the server.");
        }
        // status === "pending" | "processing" → keep polling
      } catch (e: any) {
        if (e.message?.includes("Analysis failed") || e.message?.includes("server")) {
          throw e;
        }
        // transient network error — keep polling
      }
    }
    throw new Error("Analysis timed out. Please try again.");
  };

  const reset = () => {
    setFile(null);
    setState("idle");
    setProgress(0);
    setError("");
    setStepIndex(0);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <AnimatePresence mode="wait">

        {/* ── Idle / Error: show dropzone ── */}
        {(state === "idle" || state === "error") && (
          <motion.div key="idle" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-2xl p-14 text-center cursor-pointer transition-all duration-200
                ${isDragActive ? "border-blue-500 bg-blue-50" : file ? "border-blue-300 bg-blue-50/50" : "border-slate-300 hover:border-blue-400 hover:bg-slate-50"}`}
            >
              <input {...getInputProps()} />
              <div className="flex flex-col items-center gap-4">
                <div className={`p-5 rounded-full ${file ? "bg-blue-100" : isDragActive ? "bg-blue-100" : "bg-slate-100"}`}>
                  {file
                    ? <FileText className="w-10 h-10 text-blue-500" />
                    : <Upload className={`w-10 h-10 ${isDragActive ? "text-blue-500" : "text-slate-400"}`} />
                  }
                </div>
                {file ? (
                  <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-blue-200 shadow-sm">
                    <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <span className="text-sm font-medium text-slate-700 max-w-xs truncate">{file.name}</span>
                    <span className="text-xs text-slate-400">({(file.size / 1024).toFixed(0)} KB)</span>
                    <button onClick={(e) => { e.stopPropagation(); reset(); }} className="ml-1 text-slate-300 hover:text-slate-500 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="font-semibold text-slate-700 text-lg">
                        {isDragActive ? "Drop it here!" : "Drag & drop your document"}
                      </p>
                      <p className="text-slate-400 text-sm mt-1">
                        or <span className="text-blue-500 hover:underline">browse files</span>
                      </p>
                    </div>
                    <p className="text-xs text-slate-400">PDF or TXT · Max 10 MB</p>
                  </>
                )}
              </div>
            </div>

            {state === "error" && error && (
              <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }}
                className="mt-3 flex items-center gap-2 text-red-600 bg-red-50 border border-red-100 px-4 py-3 rounded-xl text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </motion.div>
            )}

            {file && (
              <motion.button initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                onClick={handleUpload}
                className="mt-4 w-full bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5">
                <Upload className="w-5 h-5" />
                Analyze Document
              </motion.button>
            )}
          </motion.div>
        )}

        {/* ── Uploading ── */}
        {state === "uploading" && (
          <motion.div key="uploading" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="border-2 border-blue-100 bg-blue-50/40 rounded-2xl p-14 text-center">
            <div className="flex flex-col items-center gap-5">
              <div className="p-5 rounded-full bg-blue-100">
                <Upload className="w-10 h-10 text-blue-500 animate-bounce" />
              </div>
              <p className="font-semibold text-slate-700">Uploading {file?.name}…</p>
              <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                <motion.div
                  className="bg-gradient-to-r from-blue-500 to-violet-500 h-2.5 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
              <p className="text-sm text-slate-400">{progress}%</p>
            </div>
          </motion.div>
        )}

        {/* ── Analyzing ── */}
        {state === "analyzing" && (
          <motion.div key="analyzing" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="border-2 border-violet-100 bg-violet-50/30 rounded-2xl p-12">
            <div className="flex flex-col items-center gap-6">
              <div className="p-5 rounded-full bg-violet-100">
                <Loader2 className="w-10 h-10 text-violet-500 animate-spin" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-slate-800 text-lg">Analyzing your document</p>
                <p className="text-slate-400 text-sm mt-1">Usually takes 15–60 seconds</p>
              </div>
              <div className="w-full space-y-3">
                {STEPS.map((step, i) => (
                  <div key={i} className={`flex items-center gap-3 transition-all duration-500 ${
                    i < stepIndex ? "text-emerald-500" : i === stepIndex ? "text-violet-600" : "text-slate-300"
                  }`}>
                    {i < stepIndex
                      ? <CheckCircle className="w-5 h-5 flex-shrink-0" />
                      : i === stepIndex
                      ? <Loader2 className="w-5 h-5 flex-shrink-0 animate-spin" />
                      : <div className="w-5 h-5 rounded-full border-2 border-current flex-shrink-0" />
                    }
                    <span className="text-sm font-medium">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Done ── */}
        {state === "done" && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="border-2 border-emerald-200 bg-emerald-50 rounded-2xl p-14 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="p-5 rounded-full bg-emerald-100">
                <CheckCircle className="w-10 h-10 text-emerald-500" />
              </div>
              <p className="font-semibold text-emerald-700 text-xl">Analysis complete!</p>
              <p className="text-emerald-600 text-sm">Redirecting to your report…</p>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }
