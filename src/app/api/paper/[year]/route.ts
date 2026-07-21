import { NextResponse } from "next/server";
import { pool, getAllEvents, getAllConnections } from "@/lib/db";
import {
  paperEnabled,
  selectPaperEvents,
  buildPaperPrompt,
  validateIssue,
  composeFallbackIssue,
  type PaperIssue,
} from "@/lib/paper";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // LLM generation can take a while

const parseYear = (s: string): number | null => {
  const n = Number(s);
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ year: string }> },
) {
  if (!paperEnabled()) return NextResponse.json({ error: "No newsroom here" }, { status: 404 });
  const { year: ys } = await params;
  const year = parseYear(ys);
  if (year == null) return NextResponse.json({ error: "Bad year" }, { status: 400 });
  try {
    const { rows } = await pool.query(
      `SELECT content, mode FROM papers WHERE year = $1`,
      [year],
    );
    if (rows.length === 0) return NextResponse.json({ error: "Not printed yet" }, { status: 404 });
    return NextResponse.json({ issue: rows[0].content, mode: rows[0].mode });
  } catch (err) {
    console.error(`GET /api/paper/${year} failed:`, err);
    return NextResponse.json({ error: "Failed to load issue" }, { status: 500 });
  }
}

// one generation per year at a time per server instance (cheap dedupe; the
// DB upsert makes cross-instance races merely wasteful, not incorrect)
const inFlight = new Map<number, Promise<{ issue: PaperIssue; mode: string }>>();

async function callNewsroom(system: string, user: string): Promise<PaperIssue | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const model = process.env.PAPER_MODEL || "claude-sonnet-5";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4000,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok) {
    console.error(`newsroom API ${res.status}:`, (await res.text()).slice(0, 300));
    return null;
  }
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = data.content?.find((b) => b.type === "text")?.text ?? "";
  // strip accidental markdown fences, find the outermost JSON object
  const cleaned = text.replace(/^```(?:json)?\s*/m, "").replace(/```\s*$/m, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return validateIssue(JSON.parse(cleaned.slice(start, end + 1)));
  } catch {
    return null;
  }
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ year: string }> },
) {
  if (!paperEnabled()) return NextResponse.json({ error: "No newsroom here" }, { status: 404 });
  const { year: ys } = await params;
  const year = parseYear(ys);
  if (year == null) return NextResponse.json({ error: "Bad year" }, { status: 400 });
  try {
    const hasKey = !!process.env.ANTHROPIC_API_KEY;
    // cached? An llm issue is final; a template issue upgrades once a key exists.
    const { rows } = await pool.query(
      `SELECT content, mode FROM papers WHERE year = $1`,
      [year],
    );
    if (rows.length > 0 && (rows[0].mode === "llm" || !hasKey)) {
      return NextResponse.json({ issue: rows[0].content, mode: rows[0].mode });
    }

    let job = inFlight.get(year);
    if (!job) {
      job = (async () => {
        const [events, connections] = await Promise.all([
          getAllEvents(),
          getAllConnections(),
        ]);
        const ctx = selectPaperEvents(events, connections, year);
        if (ctx.events.length < 2) {
          throw Object.assign(new Error("slow news era"), { status: 422 });
        }
        let issue: PaperIssue | null = null;
        let mode = "template";
        if (hasKey) {
          const [system, user] = buildPaperPrompt(ctx);
          issue = (await callNewsroom(system, user)) ?? (await callNewsroom(system, user));
          if (issue) mode = "llm";
        }
        if (!issue) issue = composeFallbackIssue(ctx);
        await pool.query(
          `INSERT INTO papers (year, content, mode, model) VALUES ($1, $2, $3, $4)
           ON CONFLICT (year) DO UPDATE SET content = $2, mode = $3, model = $4, created_at = now()`,
          [year, JSON.stringify(issue), mode, mode === "llm" ? process.env.PAPER_MODEL || "claude-sonnet-5" : null],
        );
        return { issue, mode };
      })();
      inFlight.set(year, job);
      job.finally(() => inFlight.delete(year));
    }
    const out = await job;
    return NextResponse.json(out);
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    if (status === 422) {
      return NextResponse.json(
        { error: "Not enough happened near this date to fill a front page." },
        { status: 422 },
      );
    }
    console.error(`POST /api/paper/${year} failed:`, err);
    return NextResponse.json({ error: "The presses jammed" }, { status: 500 });
  }
}
