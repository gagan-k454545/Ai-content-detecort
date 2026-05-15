"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brain, LayoutDashboard, Upload } from "lucide-react";

export default function Navbar() {
  const path = usePathname();
  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-violet-600 rounded-lg flex items-center justify-center">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span>AI Detector</span>
        </Link>
        <div className="flex items-center gap-1">
          <NavLink href="/" label="Upload" icon={<Upload className="w-4 h-4" />} active={path === "/"} />
          <NavLink href="/dashboard" label="Dashboard" icon={<LayoutDashboard className="w-4 h-4" />} active={path.startsWith("/dashboard")} />
        </div>
      </div>
    </nav>
  );
}

function NavLink({ href, label, icon, active }: { href: string; label: string; icon: React.ReactNode; active: boolean }) {
  return (
    <Link href={href} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"}`}>
      {icon}{label}
    </Link>
  );
}
