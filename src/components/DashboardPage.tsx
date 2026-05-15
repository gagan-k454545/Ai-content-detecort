"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FileText, Brain, Shield, Clock, ChevronRight, RefreshCw, Plus } from "lucide-react";
import type { ReportSummary } from "@/types";

export default function DashboardPage() {
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch_ = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/reports");
      const d = await r.json();
      setReports(d.reports ?? []);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch_(); }, []);

  const total = reports.length;
  const aiDetected = reports.filter(r => (r.ai_score ?? 0) >= 70).length;
  const plagFound = reports.filter(r => (r.plagiarism_score ?? 0) >= 25).length;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Reports Dashboard</h1>
            <p className="text-slate-500 text-sm mt-1">{total} document{total !== 1 ? "s" : ""} analyzed</p>
          </div>
          <div className="flex gap-3">
            <button onClick={fetch_} className="flex items-center gap-2 text-sm text-slate-500 px-3 py-2 rounded-lg border border-slate-200 hover:bg-white transition-colors">
              <RefreshCw className="w-4 h-4" />Refresh
            </button>
            <Link href="/" className="flex items-center gap-2 text-sm bg-gradient-to-r from-blue-600 to-violet-600 text-white px-4 py-2 rounded-lg hover:opacity-90 transition-opacity">
              <Plus className="w-4 h-4" />New Analysis
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total Documents", value: total, icon: <FileText className="w-5 h-5 text-blue-500" />, bg: "bg-blue-50 border-blue-100" },
            { label: "AI Detected (≥70%)", value: aiDetected, icon: <Brain className="w-5 h-5 text-red-500" />, bg: "bg-red-50 border-red-100" },
            { label: "Plagiarism Found (≥25%)", value: plagFound, icon: <Shield className="w-5 h-5 text-orange-500" />, bg: "bg-orange-50 border-orange-100" },
          ].map((s, i) => (
            <div key={i} className={`${s.bg} border rounded-2xl p-5`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-500">{s.label}</span>{s.icon}
              </div>
              <p className="text-3xl font-bold text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Table */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-16 text-center">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-slate-400 text-sm">Loading reports...</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="p-16 text-center">
              <FileText className="w-14 h-14 text-slate-200 mx-auto mb-4" />
              <p className="text-slate-600 font-medium">No reports yet</p>
              <p className="text-slate-400 text-sm mt-1">Upload a document on the home page to get started.</p>
              <Link href="/" className="inline-block mt-4 text-sm text-blue-600 hover:underline font-medium">Upload your first document →</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    {["Document", "Status", "AI Score", "Plagiarism", "Date", ""].map((h, i) => (
                      <th key={i} className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-5 py-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {reports.map((r, i) => (
                    <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                      className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <FileText className="w-4 h-4 text-slate-400" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900 max-w-[180px] truncate">{r.filename}</p>
                            {r.file_size && <p className="text-xs text-slate-400">{(r.file_size / 1024).toFixed(0)} KB</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4"><StatusPill status={r.status} /></td>
                      <td className="px-5 py-4">
                        {r.ai_score != null
                          ? <ScoreBadge score={r.ai_score} highAt={70} midAt={40} />
                          : <span className="text-slate-300 text-sm">—</span>}
                      </td>
                      <td className="px-5 py-4">
                        {r.plagiarism_score != null
                          ? <ScoreBadge score={r.plagiarism_score} highAt={30} midAt={10} />
                          : <span className="text-slate-300 text-sm">—</span>}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1 text-slate-400 text-xs">
                          <Clock className="w-3 h-3" />
                          {new Date(r.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {r.status === "completed" && (
                          <Link href={`/dashboard/reports/${r.id}`}
                            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap">
                            View <ChevronRight className="w-3 h-3" />
                          </Link>
                        )}
                        {r.status === "processing" || r.status === "pending" ? (
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <RefreshCw className="w-3 h-3 animate-spin" />Processing
                          </span>
                        ) : null}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const s: Record<string, string> = {
    completed: "bg-emerald-100 text-emerald-700",
    processing: "bg-blue-100 text-blue-700",
    pending: "bg-yellow-100 text-yellow-700",
    failed: "bg-red-100 text-red-700",
  };
  return <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${s[status] ?? "bg-slate-100 text-slate-600"}`}>{status}</span>;
}

function ScoreBadge({ score, highAt, midAt }: { score: number; highAt: number; midAt: number }) {
  const color = score >= highAt ? "text-red-600 bg-red-50 border-red-100"
    : score >= midAt ? "text-orange-600 bg-orange-50 border-orange-100"
    : "text-emerald-600 bg-emerald-50 border-emerald-100";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${color}`}>
      {score.toFixed(0)}%
    </span>
  );
}
