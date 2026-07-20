import Link from "next/link";
import { LANES, CATEGORIES } from "@/lib/taxonomy";
import { CSV_COLUMNS } from "@/lib/csv";

export const metadata = { title: "CSV format — Everything Everywhere" };

// A precise, machine-readable spec for suggesting events in bulk. Written so an
// AI agent (or a careful human) can generate a valid CSV without guesswork —
// the enums below are rendered from the app's own taxonomy, so they can't drift.

const COLUMN_SPECS: { name: string; required: boolean; type: string; notes: string }[] = [
  { name: "title", required: true, type: "string", notes: "Unique, concise event name. Used for display and for parentTitle references." },
  { name: "description", required: false, type: "string", notes: "One or two factual sentences. Plain text, no markdown." },
  { name: "yearStart", required: true, type: "number", notes: "Signed Gregorian year. NEGATIVE = BCE (500 BCE → -500). Deep time works: the Big Bang is -13800000000. No commas." },
  { name: "yearEnd", required: false, type: "number", notes: "Same convention; only for events with duration (empires, wars, eras). Leave empty for point events. Must be ≥ yearStart." },
  { name: "lane", required: true, type: "enum", notes: "One key from the Lanes table below — the row the event lives in." },
  { name: "category", required: true, type: "enum", notes: "One key from the Categories table below — sets the event's color." },
  { name: "lat", required: false, type: "number", notes: "Latitude in decimal degrees (-90..90). Give coordinates whenever the event has a place — they power the map view." },
  { name: "lng", required: false, type: "number", notes: "Longitude in decimal degrees (-180..180)." },
  { name: "importance", required: false, type: "integer 1–5", notes: "5 = world-changing, 4 = major, 3 = notable (default), 2 = minor. Governs when the event appears as you zoom." },
  { name: "imageUrl", required: false, type: "url", notes: "Direct image URL (https). Usually left empty — approved events can be enriched from Wikipedia." },
  { name: "sourceUrl", required: false, type: "url", notes: "One canonical source page, e.g. the Wikipedia article." },
  { name: "sources", required: false, type: "list", notes: "Citations as `Title|https://url ; Title2|https://url2` (pipe separates title from url, ` ; ` separates entries)." },
  { name: "parentTitle", required: false, type: "string", notes: "EXACT title of an existing broader event that contains this one (e.g. D-Day Landings → World War II). Leave empty for top-level events." },
];

const EXAMPLE = `title,description,yearStart,yearEnd,lane,category,lat,lng,importance,imageUrl,sourceUrl,sources,parentTitle
Battle of Tours,Frankish forces halt the Umayyad advance into western Europe.,732,,europe,war,47.39,0.69,4,,https://en.wikipedia.org/wiki/Battle_of_Tours,Wikipedia — Battle of Tours|https://en.wikipedia.org/wiki/Battle_of_Tours,
Heian Court Culture,Aristocratic court culture flourishes in Kyoto; The Tale of Genji is written.,794,1185,eastasia,culture,35.01,135.77,3,,https://en.wikipedia.org/wiki/Heian_period,,
Operation Overlord Planning,Allied planners prepare the Normandy invasion.,1943,1944,europe,war,51.5,-0.13,2,,,,World War II`;

export default function CsvFormatPage() {
  return (
    <div className="min-h-dvh bg-[#070912] text-slate-100">
      <header className="flex items-center justify-between border-b border-white/10 bg-slate-950/60 px-5 py-3 backdrop-blur-md">
        <h1 className="text-[15px] font-semibold tracking-tight">CSV format for suggesting events</h1>
        <Link href="/" className="text-xs text-sky-400 hover:underline">← Back to the timeline</Link>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-5 py-8 text-sm leading-relaxed text-slate-300">
        <section>
          <p>
            You can propose events in bulk by uploading a CSV in the <b>⇅ CSV</b> dialog, or by
            POSTing JSON to <code className="rounded bg-white/10 px-1">/api/suggestions</code>.
            Suggestions land in a review queue — nothing appears on the timeline until a human
            approves it. This page is the authoritative spec; the enum tables are generated from
            the app&apos;s own taxonomy.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-slate-100">Columns</h2>
          <p className="mb-3">
            Header row required, exactly these column names (order shown):{" "}
            <code className="rounded bg-white/10 px-1 font-mono text-xs">{CSV_COLUMNS.join(",")}</code>.
            Standard CSV quoting: wrap a cell in double quotes if it contains commas or newlines;
            escape inner quotes by doubling them.
          </p>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-medium">column</th>
                  <th className="px-3 py-2 font-medium">required</th>
                  <th className="px-3 py-2 font-medium">type</th>
                  <th className="px-3 py-2 font-medium">notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {COLUMN_SPECS.map((c) => (
                  <tr key={c.name}>
                    <td className="px-3 py-2 font-mono text-sky-300">{c.name}</td>
                    <td className="px-3 py-2">{c.required ? "yes" : "no"}</td>
                    <td className="px-3 py-2 font-mono">{c.type}</td>
                    <td className="px-3 py-2 text-slate-400">{c.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="mb-2 text-base font-semibold text-slate-100">Lanes (regions)</h2>
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500"><tr><th className="py-1 pr-3 font-medium">key</th><th className="py-1 font-medium">meaning</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {LANES.map((l) => (
                  <tr key={l.key}>
                    <td className="py-1.5 pr-3 font-mono text-sky-300">{l.key}</td>
                    <td className="py-1.5 text-slate-400">{l.label} — {l.blurb}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="mb-2 text-base font-semibold text-slate-100">Categories</h2>
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500"><tr><th className="py-1 pr-3 font-medium">key</th><th className="py-1 font-medium">meaning</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {CATEGORIES.map((c) => (
                  <tr key={c.key}>
                    <td className="py-1.5 pr-3 font-mono" style={{ color: c.color }}>{c.key}</td>
                    <td className="py-1.5 text-slate-400">{c.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-slate-100">Example CSV</h2>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-slate-950 p-4 text-[11px] leading-relaxed text-slate-300">{EXAMPLE}</pre>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-slate-100">API alternative (for agents)</h2>
          <p className="mb-2">
            Skip the CSV entirely and POST JSON. Field names match the columns (camelCase);{" "}
            <code className="rounded bg-white/10 px-1">sources</code> is an array of{" "}
            <code className="rounded bg-white/10 px-1">{"{ title, url }"}</code>, and{" "}
            <code className="rounded bg-white/10 px-1">parentId</code> (numeric id) replaces{" "}
            <code className="rounded bg-white/10 px-1">parentTitle</code>. At most 200 events per request.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-slate-950 p-4 text-[11px] leading-relaxed text-slate-300">{`POST /api/suggestions
Content-Type: application/json

{
  "suggester": "your name (optional)",
  "events": [
    {
      "title": "Battle of Tours",
      "description": "Frankish forces halt the Umayyad advance into western Europe.",
      "yearStart": 732,
      "yearEnd": null,
      "lane": "europe",
      "category": "war",
      "lat": 47.39, "lng": 0.69,
      "importance": 4,
      "sources": [{ "title": "Wikipedia — Battle of Tours", "url": "https://en.wikipedia.org/wiki/Battle_of_Tours" }]
    }
  ]
}

→ 201 { "submitted": 1 }   (or 400 with { "error": "Event 1: …" })`}</pre>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-slate-100">Ground rules</h2>
          <ul className="list-disc space-y-1 pl-5 text-slate-400">
            <li>Real, well-documented events only — every suggestion should be verifiable from its source link.</li>
            <li>Check the timeline first: duplicates of existing events will be rejected.</li>
            <li>Years are astronomical-style signed numbers: 500 BCE is -500, 2020 CE is 2020. Never write &quot;BC&quot;/&quot;AD&quot; in year cells.</li>
            <li>Suggestions are reviewed by a human before they appear — nothing publishes automatically.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
