import Link from "next/link";
import { pool } from "@/lib/db";

// Site-wide navigation bar for full pages (the explorer keeps its own toolbar).
export default async function AppNav({ active }: { active?: "timeline" | "stories" | "paper" }) {
  // the paper link shows where a newsroom key exists OR the archive has issues
  let showPaper = !!process.env.ANTHROPIC_API_KEY;
  if (!showPaper) {
    try {
      showPaper = (await pool.query(`SELECT 1 FROM papers LIMIT 1`)).rows.length > 0;
    } catch {
      showPaper = false;
    }
  }
  const item = (href: string, label: string, key: "timeline" | "stories" | "paper") => (
    <Link
      href={href}
      className={`press rounded-lg px-3 py-1.5 text-sm font-medium transition ${
        active === key
          ? "bg-white/10 text-white"
          : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/70 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-violet-500 text-sm font-bold text-slate-950">
            ✦
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-slate-100">Everything Everywhere</span>
        </Link>
        <nav className="ml-auto flex items-center gap-1">
          {item("/", "⏱ Timeline", "timeline")}
          {item("/stories", "📖 Stories", "stories")}
          {showPaper && item("/paper", "📰 The Paper", "paper")}
        </nav>
      </div>
    </header>
  );
}
