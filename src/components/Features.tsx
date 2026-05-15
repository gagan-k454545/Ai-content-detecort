"use client";
import { motion } from "framer-motion";
import { Brain, Shield, BarChart3, FileText, Zap, Lock } from "lucide-react";

const features = [
  { icon: <Brain className="w-6 h-6" />, color: "text-blue-500 bg-blue-50", title: "AI Content Detection", desc: "GPT-2 perplexity scoring combined with burstiness analysis and stylometric signals to identify AI-generated text." },
  { icon: <Shield className="w-6 h-6" />, color: "text-violet-500 bg-violet-50", title: "Plagiarism Detection", desc: "Sentence-level embeddings compared against your entire document corpus using cosine similarity and pgvector." },
  { icon: <BarChart3 className="w-6 h-6" />, color: "text-emerald-500 bg-emerald-50", title: "Paragraph Breakdown", desc: "Every paragraph scored individually. See exactly which sections are flagged with per-signal explanations." },
  { icon: <FileText className="w-6 h-6" />, color: "text-orange-500 bg-orange-50", title: "PDF & TXT Support", desc: "PyMuPDF-powered extraction handles complex academic PDFs, multi-column layouts, and embedded fonts." },
  { icon: <Zap className="w-6 h-6" />, color: "text-yellow-500 bg-yellow-50", title: "Fast Analysis", desc: "Results in 15–60 seconds. Models are preloaded at startup — no cold start delays during analysis." },
  { icon: <Lock className="w-6 h-6" />, color: "text-slate-500 bg-slate-50", title: "Private Storage", desc: "Files stored in private Supabase buckets. Never public. Auto-expiring signed URLs for secure access." },
];

export default function Features() {
  return (
    <section className="py-24 px-6 bg-white">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-4">Everything you need to verify documents</h2>
          <p className="text-slate-500 max-w-xl mx-auto">Built with open-source ML models — no third-party API dependency, full control over accuracy.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
              className="p-6 rounded-2xl border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${f.color}`}>{f.icon}</div>
              <h3 className="font-semibold text-slate-900 mb-2">{f.title}</h3>
              <p className="text-slate-500 text-sm leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
