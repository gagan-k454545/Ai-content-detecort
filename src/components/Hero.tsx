"use client";
import { motion } from "framer-motion";
import { Brain, Shield, Zap } from "lucide-react";

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-violet-950 text-white py-24 px-6">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-violet-500/20 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-sm px-4 py-2 rounded-full mb-8">
            <Zap className="w-3 h-3" /> Powered by GPT-2 & Sentence Transformers
          </div>

          <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
            Detect AI Content &{" "}
            <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
              Plagiarism
            </span>
            <br />in Seconds
          </h1>

          <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10">
            Upload any PDF or TXT document. Get instant paragraph-by-paragraph analysis
            with AI probability scores and plagiarism matching.
          </p>

          <div className="flex flex-wrap justify-center gap-6 text-sm text-slate-400">
            {[
              { icon: <Brain className="w-4 h-4 text-blue-400" />, label: "GPT-2 Perplexity Analysis" },
              { icon: <Shield className="w-4 h-4 text-violet-400" />, label: "Semantic Plagiarism Detection" },
              { icon: <Zap className="w-4 h-4 text-emerald-400" />, label: "Results in under 60s" },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                {item.icon}
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
