"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Brain, Shield, FileText, AlertTriangle, CheckCircle,
  Clock, ChevronDown, ChevronUp, ArrowLeft, Globe, RefreshCw
} from "lucide-react";
import type { Report, ParagraphResult, WebMatch } from "@/types";

export default function ReportPage() {
  const params = useParams();
  const router = useRouter();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [polling, setPolling] = useState(false);

  const fetchReport = async () => {
    const res = await fetch(`/api/reports/${params.id}`);
    const data = await res.json();
    setReport(data);
    return data;
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;

    const init = async () => {
      const data = await fetchReport();
      setLoading(false);

      // If still processing, poll every 4s
      if (data.status === "pending" || data.status === "processing") {
        setPolling(true);
        interval = setInterval(async () => {
          const updated = await fetchReport();
          if (updated.status === "completed" || updated.status === "failed") {
            clearInterval(interval);
            setPolling(false);
          }
        }, 4000);
      }
    };

    init();
    return () => { if (interval) clearInterval(interval); };
  }, [params.id]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-slate-400">Loading report...</p>
      </div>
    </div>
  );

  if (!report) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-red-500">Report not found.</p>
    </div>
  );

  // Still processing
  if (report.status === "pending" || report.status === "processing") return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center space-y-4 p-10 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-sm mx-auto">
        <div className="w-14 h-14 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="font-semibold text-slate-800">Analysis in progress</p>
        <p className="text-slate-400 text-sm capitalize">{report.status}… checking every 4 seconds</p>
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <RefreshCw className="w-3 h-3 animate-spin" /> Auto-refreshing
        </div>
      </div>
    </div>
  );

  if (report.status === "failed") return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center p-10 bg-white rounded-2xl border border-red-100 shadow-sm max-w-sm">
        <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <p className="font-semibold text-red-700 mb-2">Analysis failed</p>
        <p className="text-slate-500 text-sm">{report.error_message ?? "Unknown error"}</p>
        <button onClick={() => router.push("/")} className="mt-6 text-sm text-blue-600 hover:underline">
          ← Try another document
        </button>
      </div>
    </div>
  );

  const aiColor = scoreColor(report.ai_score ?? 0, 70, 40);
  const plColor = scoreColor(report.plagiarism_score ?? 0, 30, 10);
  const hasWebMatches = report.web_matches && report.web_matches.length > 0;
  const hasCorpusMatches = report.matched_sentences && report.matched_sentences.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <button onClick={() => router.push("/dashboard")}
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Analysis Report</h1>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <span className="flex items-center gap-1.5 text-slate-500 text-sm">
                  <FileText className="w-4 h-4" />{report.filename}
                </span>
                {report.word_count && (
                  <span className="text-slate-400 text-xs">{report.word_count.toLocaleString()} words</span>
                )}
                <span className="flex items-center gap-1 text-slate-400 text-xs">
                  <Clock className="w-3 h-3" />{new Date(report.created_at).toLocaleString()}
                </span>
              </div>
            </div>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700">
              Completed
            </span>
          </div>
        </motion.div>

        {/* Score Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <ScoreCard title="AI Content" score={report.ai_score} label={report.ai_label}
            icon={<Brain className="w-6 h-6" />} c={aiColor} delay={0.1} />
          <ScoreCard title="Plagiarism" score={report.plagiarism_score} label={report.plagiarism_label}
            icon={<Shield className="w-6 h-6" />} c={plColor} delay={0.2} />
        </div>

        {/* Summary stats */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}
          className="grid grid-cols-4 gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          {[
            { label: "Paragraphs", value: report.paragraph_results?.length ?? 0 },
            { label: "High AI", value: report.paragraph_results?.filter(p => p.ai_score_percent >= 70).length ?? 0 },
            { label: "Corpus matches", value: report.matched_sentences?.length ?? 0 },
            { label: "Web matches", value: report.web_matches?.length ?? 0 },
          ].map((s, i) => (
            <div key={i} className="text-center">
              <p className="text-2xl font-bold text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500 mt-1">{s.label}</p>
            </div>
          ))}
        </motion.div>

        {/* Paragraph breakdown */}
        {report.paragraph_results && report.paragraph_results.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">Paragraph Analysis</h2>
              <p className="text-sm text-slate-500 mt-1">Click any row to see all 5 detection signals.</p>
            </div>
            <div className="divide-y divide-slate-50">
              {report.paragraph_results.map((para, i) => (
                <ParagraphRow key={i} para={para} index={i}
                  expanded={expanded === i} onToggle={() => setExpanded(expanded === i ? null : i)} />
              ))}
            </div>
          </motion.div>
        )}

        {/* Corpus plagiarism matches */}
        {hasCorpusMatches && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
            className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                <h2 className="text-lg font-semibold text-slate-900">Database Matches</h2>
                <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">
                  {report.matched_sentences.length} sentence{report.matched_sentences.length !== 1 ? "s" : ""}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">Matched sentences found in previously uploaded documents.</p>
            </div>
            <div className="divide-y divide-slate-50">
              {report.matched_sentences.map((m, i) => (
                <div key={i} className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                      m.similarity >= 0.95 ? "bg-red-50 text-red-700 border-red-100"
                      : "bg-orange-50 text-orange-700 border-orange-100"
                    }`}>{(m.similarity * 100).toFixed(1)}% match</span>
                    <span className="text-xs text-slate-400">Source: {m.matched_in_file}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-orange-50 border border-orange-100 rounded-xl p-4">
                      <p className="text-xs font-semibold text-orange-600 mb-2">Submitted text</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{m.sentence}</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                      <p className="text-xs font-semibold text-slate-500 mb-2">Matched source</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{m.matched_sentence}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Web plagiarism matches */}
        {hasWebMatches && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.40 }}
            className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-blue-500" />
                <h2 className="text-lg font-semibold text-slate-900">Web Matches</h2>
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                  {report.web_matches.length} source{report.web_matches.length !== 1 ? "s" : ""}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">Sentences found on the public web.</p>
            </div>
            <div className="divide-y divide-slate-50">
              {report.web_matches.map((m, i) => (
                <WebMatchRow key={i} match={m} />
              ))}
            </div>
          </motion.div>
        )}

        {/* All clear */}
        {!hasCorpusMatches && !hasWebMatches && (report.ai_score ?? 0) < 40 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
            className="bg-emerald-50 border border-emerald-100 rounded-2xl p-10 text-center">
            <CheckCircle className="w-14 h-14 text-emerald-400 mx-auto mb-4" />
            <p className="font-semibold text-emerald-700 text-xl">Document looks original</p>
            <p className="text-emerald-600 text-sm mt-2">Low AI probability. No plagiarism matches found.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ParagraphRow({ para, index, expanded, onToggle }: {
  para: ParagraphResult; index: number; expanded: boolean; onToggle: () => void;
}) {
  const hex = hexColor(para.ai_score_percent);
  const signals = [
    { label: "Perplexity", value: para.perplexity.toFixed(1), sub: "lower = more AI", prob: para.perplexity_ai_prob },
    { label: "Burstiness", value: `${(para.burstiness_ai_prob * 100).toFixed(0)}%`, sub: "sentence variation", prob: para.burstiness_ai_prob },
    { label: "Stylometric", value: `${(para.stylometric_ai_prob * 100).toFixed(0)}%`, sub: "writing patterns", prob: para.stylometric_ai_prob },
    { label: "Entropy", value: `${(para.entropy_ai_prob * 100).toFixed(0)}%`, sub: "token randomness", prob: para.entropy_ai_prob },
    { label: "Repetition", value: `${(para.repetition_ai_prob * 100).toFixed(0)}%`, sub: "n-gram reuse", prob: para.repetition_ai_prob },
  ];

  return (
    <div className="p-5 hover:bg-slate-50/50 transition-colors">
      <div className="flex items-start gap-4 cursor-pointer" onClick={onToggle}>
        <span className="text-xs text-slate-400 font-mono w-6 pt-1 flex-shrink-0">#{index + 1}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
              <motion.div className="h-2 rounded-full" initial={{ width: 0 }}
                animate={{ width: `${para.ai_score_percent}%` }}
                transition={{ duration: 0.7, delay: index * 0.04 }}
                style={{ backgroundColor: hex }} />
            </div>
            <span className="text-sm font-bold w-10 text-right flex-shrink-0" style={{ color: hex }}>
              {para.ai_score_percent.toFixed(0)}%
            </span>
            <span className="text-xs text-slate-400 w-28 flex-shrink-0 hidden sm:block">{para.label}</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">{para.text_preview}</p>
        </div>
        <div className="text-slate-300 flex-shrink-0 pt-1">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      {expanded && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
          className="mt-4 ml-10 grid grid-cols-3 sm:grid-cols-5 gap-2">
          {signals.map((s, i) => (
            <div key={i} className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">{s.label}</p>
              <p className="text-base font-bold text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-400 mt-0.5 mb-2 leading-tight">{s.sub}</p>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-1.5 rounded-full transition-all"
                  style={{ width: `${s.prob * 100}%`, backgroundColor: hexColor(s.prob * 100) }} />
              </div>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

function WebMatchRow({ match }: { match: WebMatch }) {
  return (
    <div className="p-5 space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border flex-shrink-0 ${
          match.match_type === "exact"
            ? "bg-red-50 text-red-700 border-red-100"
            : "bg-yellow-50 text-yellow-700 border-yellow-100"
        }`}>
          {match.match_type === "exact" ? "Exact match" : "Near match"}
        </span>
        <a href={match.url} target="_blank" rel="noopener noreferrer"
          className="text-xs text-blue-600 hover:underline truncate max-w-xs">
          {match.url}
        </a>
      </div>
      <div className="space-y-2">
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
          <p className="text-xs font-semibold text-blue-600 mb-1">Submitted sentence</p>
          <p className="text-sm text-slate-700">{match.sentence}</p>
        </div>
        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
          <p className="text-xs font-semibold text-slate-500 mb-1">{match.title}</p>
          <p className="text-sm text-slate-600 leading-relaxed">{match.snippet}</p>
        </div>
      </div>
    </div>
  );
}

function ScoreCard({ title, score, label, icon, c, delay }: {
  title: string; score: number | null; label: string | null;
  icon: React.ReactNode; c: ReturnType<typeof scoreColor>; delay: number;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-xl ${c.bg}`}><div className={c.icon}>{icon}</div></div>
          <span className="font-semibold text-slate-800">{title}</span>
        </div>
        {label && <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${c.badge}`}>{label}</span>}
      </div>
      <div className="flex items-center gap-5">
        <div className="relative w-24 h-24 flex-shrink-0">
          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r="38" fill="none" stroke="#f1f5f9" strokeWidth="10" />
            <circle cx="48" cy="48" r="38" fill="none" stroke={c.stroke} strokeWidth="10"
              strokeDasharray={`${2 * Math.PI * 38}`}
              strokeDashoffset={`${2 * Math.PI * 38 * (1 - (score ?? 0) / 100)}`}
              strokeLinecap="round" className="transition-all duration-1000" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xl font-bold text-slate-900">
              {score != null ? `${score.toFixed(0)}%` : "—"}
            </span>
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-1">Score</p>
          <p className={`text-3xl font-bold ${c.text}`}>{score != null ? `${score.toFixed(1)}%` : "Pending"}</p>
          <p className="text-sm text-slate-400 mt-1">
            {score != null ? (score >= 70 ? "High risk" : score >= 40 ? "Moderate risk" : "Low risk") : ""}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

function hexColor(s: number) {
  if (s >= 75) return "#ef4444";
  if (s >= 50) return "#f97316";
  if (s >= 25) return "#eab308";
  return "#22c55e";
}

function scoreColor(score: number, highAt: number, midAt: number) {
  if (score >= highAt) return { bg: "bg-red-50", icon: "text-red-500", badge: "bg-red-100 text-red-700", stroke: "#ef4444", text: "text-red-500" };
  if (score >= midAt) return { bg: "bg-orange-50", icon: "text-orange-500", badge: "bg-orange-100 text-orange-700", stroke: "#f97316", text: "text-orange-500" };
  return { bg: "bg-emerald-50", icon: "text-emerald-500", badge: "bg-emerald-100 text-emerald-700", stroke: "#22c55e", text: "text-emerald-500" };
}
