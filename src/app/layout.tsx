import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Detector — Check AI & Plagiarism in Documents",
  description: "Upload PDF or TXT documents to detect AI-generated content and plagiarism instantly.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50">{children}</body>
    </html>
  );
}
