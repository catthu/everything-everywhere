import type { Connection, HistoryEvent } from "./taxonomy";
import { LANE_MAP, CATEGORY_MAP } from "./taxonomy";
import { formatYear, proximityWindow } from "./timescale";

// ── The World Street Journal ──
// The feature is enabled only where a newsroom exists: no ANTHROPIC_API_KEY →
// no nav links, no pages, no API (server-side check; safe in client bundles
// because callers are all server components / routes).
export const paperEnabled = () => !!process.env.ANTHROPIC_API_KEY;

// A generated period newspaper front page for any date on the timeline. The
// "recent past" is the era-appropriate logarithmic window (a 1969 issue covers
// ~2 years; a 1000 CE issue covers ~±50, like the WSJ's own millennium spoof;
// a deep-time issue covers megayears). Articles may only draw on events the
// reader of that date could know about — nothing after the issue date.

export interface PaperArticle {
  title: string;
  deck?: string; // subhead
  body: string[]; // paragraphs
}

export interface PaperIssue {
  masthead: string; // "The World Street Journal."
  dateline: string; // "Anno 1969 · Morning Edition" — never invents a month/day
  edition: string; // "Vol. XII · No. 4" — playful
  price: string; // era-appropriate gag: "3 Cowrie Shells", "10 New Pence"
  motto?: string;
  lead: PaperArticle;
  secondary?: PaperArticle;
  whatsNews: { business: string[]; world: string[] };
  outlook?: PaperArticle; // analysis column drawing on causal connections
  notice?: string; // small-print gag at the foot of the page
  imageEventId?: number; // event whose enrichment image illustrates the page
}

export interface PaperEventContext {
  issueYear: number;
  events: HistoryEvent[]; // knowable at the issue date, most newsworthy first
  connections: Connection[]; // links among (or into) those events
}

// How far back an issue's "news window" reaches. Twice the proximity window:
// a paper reports the recent past, so the whole window sits behind the date.
export function paperLookback(year: number): number {
  return proximityWindow(year) * 2;
}

// Newsworthiness: recent + important beats merely important. Ongoing spans
// (wars, dynasties) stay eligible as "continuing coverage".
export function selectPaperEvents(
  events: HistoryEvent[],
  connections: Connection[],
  year: number,
  cap = 14,
): PaperEventContext {
  const lookback = paperLookback(year);
  const from = year - lookback;
  const eligible = events.filter((e) => {
    if (e.yearStart > year) return false; // the future is not yet news
    if (e.yearStart >= from) return true; // began recently
    // began earlier but still ongoing at the issue date
    return e.yearEnd != null && e.yearEnd >= from;
  });
  const score = (e: HistoryEvent) => {
    const age = Math.max(0, year - e.yearStart);
    const recency = Math.max(0, 1 - age / (lookback * 2)); // 1 = brand new
    return e.importance * (0.55 + 0.45 * recency);
  };
  const picked = eligible.sort((a, b) => score(b) - score(a)).slice(0, cap);
  const ids = new Set(picked.map((e) => e.id));
  const rel = connections.filter((c) => ids.has(c.fromId) && ids.has(c.toId));
  return { issueYear: year, events: picked, connections: rel };
}

const describeEvent = (e: HistoryEvent, year: number): string => {
  const lane = LANE_MAP[e.lane]?.label ?? e.lane;
  const cat = CATEGORY_MAP[e.category]?.label ?? e.category;
  const when =
    e.yearEnd != null && e.yearEnd >= year
      ? `ongoing since ${formatYear(e.yearStart)}`
      : e.yearEnd != null
        ? `${formatYear(e.yearStart)}–${formatYear(e.yearEnd)}`
        : formatYear(e.yearStart);
  return `- [id ${e.id}] ${e.title} (${when}; ${lane}; ${cat}; importance ${e.importance}/5): ${e.description}`;
};

// The prompt sent to the model. Returns [system, user].
export function buildPaperPrompt(ctx: PaperEventContext): [string, string] {
  const { issueYear, events, connections } = ctx;
  const byId = new Map(events.map((e) => [e.id, e]));
  const connLines = connections
    .map((c) => {
      const f = byId.get(c.fromId)!;
      const t = byId.get(c.toId)!;
      return `- "${f.title}" → "${t.title}" (${c.kind}${c.label ? `: ${c.label}` : ""})`;
    })
    .join("\n");

  const system = `You are the entire newsroom of "The World Street Journal." — a loving parody of the Wall Street Journal's front page (in the spirit of its famous January 1, 1000 millennium edition). You write an issue dated to a given moment in history, in period-appropriate voice: dry, precise, lightly witty broadsheet prose. House style: headlines in title case; a skeptical business-desk sensibility even for pre-monetary eras; datelines and units of the period.

ABSOLUTE RULE — the knowledge cutoff is the issue date. The writers know nothing after it: no foreshadowing, no "would later", no modern framing. Beware: the record notes you receive are written by later historians and may leak the future (end dates, outcomes, legacies) — silently discard any fact dated after the issue year. Uncertain contemporary knowledge (rumor, distant reports arriving late) is fine and encouraged for flavor.

Ground every article in the provided events. You may add period color (how news travels, what merchants grumble about) but never invent major facts, people, or events beyond light texture. Never invent a specific month or day for the issue date or for events — the record keeps years only.

Respond with ONLY a JSON object, no markdown fences, matching:
{
  "masthead": "The World Street Journal.",
  "dateline": string,        // e.g. "Anno 1969 · Morning Edition" — NO invented month/day
  "edition": string,         // playful Vol./No. line
  "price": string,           // era-appropriate price gag
  "motto": string,           // optional one-liner under the masthead
  "lead": { "title": string, "deck": string, "body": [3-5 paragraphs] },
  "secondary": { "title": string, "deck": string, "body": [2-3 paragraphs] },
  "whatsNews": { "business": [3-5 one-sentence briefs], "world": [3-5 one-sentence briefs] },
  "outlook": { "title": string, "body": [2-3 paragraphs] },  // analysis: why things connect
  "notice": string,          // small-print gag at the foot of the page
  "imageEventId": number     // the id of the event best served by an illustration
}`;

  const user = `Issue date: ${formatYear(issueYear)}.

The recent record (newsworthiest first — the lead should come from the top of this list):
${events.map((e) => describeEvent(e, issueYear)).join("\n")}
${connLines ? `\nCausal threads among these (fodder for the Outlook column):\n${connLines}` : ""}

Write the front page.`;

  return [system, user];
}

// Validate + normalise whatever the model returned into a PaperIssue.
export function validateIssue(raw: unknown): PaperIssue | null {
  if (typeof raw !== "object" || raw == null) return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown): string | undefined =>
    typeof v === "string" && v.trim() ? v.trim() : undefined;
  const strs = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && !!s.trim()) : [];
  const article = (v: unknown): PaperArticle | undefined => {
    if (typeof v !== "object" || v == null) return undefined;
    const a = v as Record<string, unknown>;
    const title = str(a.title);
    const body = strs(a.body);
    if (!title || body.length === 0) return undefined;
    return { title, deck: str(a.deck), body };
  };
  const lead = article(o.lead);
  if (!lead) return null;
  const wn = (o.whatsNews ?? {}) as Record<string, unknown>;
  return {
    masthead: str(o.masthead) ?? "The World Street Journal.",
    dateline: str(o.dateline) ?? "",
    edition: str(o.edition) ?? "Vol. I · No. 1",
    price: str(o.price) ?? "Priceless",
    motto: str(o.motto),
    lead,
    secondary: article(o.secondary),
    whatsNews: { business: strs(wn.business), world: strs(wn.world) },
    outlook: article(o.outlook),
    notice: str(o.notice),
    imageEventId: typeof o.imageEventId === "number" ? o.imageEventId : undefined,
  };
}

// Era-appropriate price gag for the template fallback.
export function fallbackPrice(year: number): string {
  if (year < -10000) return "3 Fine Flint Flakes";
  if (year < -800) return "1 Shekel of Barley";
  if (year < 500) return "2 Bronze Coins";
  if (year < 1500) return ".25 Silver Dirham";
  if (year < 1900) return "Two Pence";
  if (year < 1975) return "10 Cents";
  return "$2.50 (digital edition free)";
}

// No-API-key fallback: compose a readable issue straight from the event data.
// Honest about what it is — the voice upgrade arrives when a key is configured.
export function composeFallbackIssue(ctx: PaperEventContext): PaperIssue {
  const { issueYear, events, connections } = ctx;
  const [top, ...rest] = events;
  const byId = new Map(events.map((e) => [e.id, e]));
  const sentence = (e: HistoryEvent) => `${e.title} — ${e.description}`;
  const isBiz = (e: HistoryEvent) =>
    e.category === "economy" || e.category === "science" || e.category === "exploration";
  const business = rest.filter(isBiz).slice(0, 5).map(sentence);
  const world = rest.filter((e) => !isBiz(e)).slice(0, 5).map(sentence);
  const outlookConn = connections[0];
  return {
    masthead: "The World Street Journal.",
    dateline: `Anno ${formatYear(issueYear)} · Morning Edition`,
    edition: "Vol. I · No. 1",
    price: fallbackPrice(issueYear),
    motto: "All the past that's fit to print",
    lead: top
      ? {
          title: top.title,
          deck:
            top.yearEnd != null && top.yearEnd >= issueYear
              ? `Ongoing since ${formatYear(top.yearStart)}`
              : `Reported ${formatYear(top.yearStart)}`,
          body: [top.description],
        }
      : { title: "A Quiet Season", body: ["Little of note reaches our correspondents."] },
    whatsNews: { business, world },
    outlook: outlookConn
      ? {
          title: "The Outlook",
          body: [
            `${byId.get(outlookConn.fromId)?.title} → ${byId.get(outlookConn.toId)?.title}: ${outlookConn.label || "one thing led to another"}.`,
          ],
        }
      : undefined,
    notice:
      "Set by the compositors from the wire record alone — the newsroom failed to file by deadline.",
    imageEventId: events.find((e) => e.imageUrl)?.id,
  };
}
