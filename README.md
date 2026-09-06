# Everything Everywhere

*The whole history of the world* — an interactive, deep-time timeline of everything,
from the Big Bang to today, laid out region by region so you can see what was
happening everywhere at once. (Yes, the name is a pun.)

## What it does

- **Regional swimlanes, expandable to polities.** Ten macro-region lanes (Cosmos,
  Earth & Life, and eight world regions) share one horizontal time axis — scroll to
  1500 and see the Mughal Empire, the fall of the Aztecs, the Reformation, and the
  Columbian Exchange in one vertical slice. Click a lane's label to **expand it into
  its polities** (Rome → Byzantium, Ancient → modern Egypt, the Chinese dynasties…),
  each drawn as a **lifespan bar** so you can see a state begin, end, and be
  succeeded. A polity is a political entity with a lifespan, nested under a
  macro-region; defunct states have an end date, and ancient/modern versions of a
  place are simply two polities in the same lane. Events carry an optional polity.
- **Deep-time zoom.** A logarithmic "years ago" scale lets 13.8 billion years and
  the last decade coexist on one axis. Drag to pan, scroll to zoom, or jump with the
  presets (Big Bang → Dinosaurs → Antiquity → 1500 → Modern).
- **Semantic zoom (level of detail).** Like Google Maps, the timeline shows *more
  general* events when you're zoomed out and reveals detail as you zoom in — two
  mechanisms working together:
  - **Generality tiers.** Every event has an importance 1–5; the less general it is,
    the more you must zoom in before it appears. Fully zoomed out you see only the
    marquee events (~40 of them, uncluttered); each zoom step fades in the next tier.
    It's tunable in `src/lib/eventLod.ts` (`TIER_REVEAL_ZOOM`).
  - **Density decluttering — continuous zoom levels.** Within each lane, events
    compete for horizontal space like map labels: higher-importance events claim
    their spot, and the rest fade in smoothly the moment zooming opens enough room
    (`declutter` in `src/lib/eventLod.ts`). Dense stretches (19th-century Europe)
    thin out to stay readable while sparse lanes show everything; selected, story,
    and search-matched events always punch through.
  - **Containment hierarchy.** Events also form a shallow tree — "World War II"
    *contains* Pearl Harbor, Stalingrad, D-Day, the Holocaust… Zoomed out you see one
    dot with a ⊕count badge (click it to fly in); as its span grows wide enough on
    screen the composite **morphs into a labeled band** and its children fade in, each
    in its own lane. It's containment, not filtering — like clusters opening on a map.
    A composite's panel offers "Contains N → zoom in"; a child's panel links up to its
    parent. Add/edit events pick a parent; CSV has a `parentTitle` column.
- **Region ribbons for global events.** Events in the Global lane are things that
  happened *across* regions — pandemics, world wars, trade networks. Each carries a
  curated list of the lanes it touched; select (or hover) one and a **ribbon** lights
  up every affected lane across the timeline, with the panel listing the regions it
  **Spanned**. Placeless events (GPS, Bitcoin…) simply have no ribbon.
- **"Around the world" slice.** Click any moment and a panel lists what happened
  near that year, grouped by region — the core "same time, different places" view.
  **Drag across the timeline** (or across the map's time-strip) to sweep out a
  **time range** instead: the panel then lists *every* event in the selected span,
  region by region, with a highlighted band on the axis and a clearable range chip.
  (On the main timeline plain drag selects a range; **Shift-drag** still pans, as do
  the arrow keys and scroll wheel.)
- **Synced, zoomable world map — with deep-time geography.** Toggle to a full world
  map of geolocated events with the **🗺 Map** button. **Drag to pan, scroll/pinch to
  zoom** into a region (+/−/reset controls too) — and like the timeline, pins
  **declutter by importance in screen space**, so a crowded continent stays legible
  and zooming in reveals the events hidden underneath. A thin time
  scroller lets you scrub the years, highlighting events in the visible window. And
  the basemap matches the era: a **starfield before Earth exists**, an **ocean world**
  for the deep Precambrian, real **reconstructed paleocoastlines** for the last ~1 Gyr
  (Rodinia → Pangaea → its breakup, via GPlates · Merdith 2021, baked at several ages
  in `src/data/paleomaps.json`), and the modern map from the last few million years
  onward (with an Ice-Age note across the human-origins window). Regenerate with
  `npm run paleomaps`.
- **Cause-and-effect threads.** Events are linked by directed arcs — many of them
  cross-regional (Chinese gunpowder → the fall of Constantinople → Columbus →
  the Columbian Exchange). Arcs sit faint by default; click an event to light up
  its threads on both the timeline and the map, and use **Link to…** to draw new
  ones yourself. Toggle the whole web with **⤳ Threads**.
- **Stories.** A **story** is a named, ordered set of events forming a narrative
  (small or spanning the globe). **📖 Stories** goes to the **`/stories`** section —
  an index plus a readable, cited commentary page per story (`/stories/[id]`).
  Opening a story on the timeline/map **flies the view** to it, threads a coloured
  **path** through its events on the timeline and a **journey line** on the map, dims
  everything else, and gives you a **stepper** to play through it. Each event's panel
  shows the stories it's **Part of**. Seeded with **14**, from *From the Big Bang to Us*
  and *The Glory of Ancient Greece* to *The Islamic Golden Age*, *The Mongol Century*,
  *The Scientific Revolution*, *The Making of Modern Japan*, *The World at War*, *Faiths
  That Shaped the World*, *The Making of Money*, and *Civilizations of the Ancient Americas*.
- **Suggest & review — public-safe contributions.** The dataset is intentionally
  incomplete, but on a public deploy visitors don't edit it directly. They see
  **💡 Suggest event** (the same rich form) and can propose events **in bulk via
  CSV** — everything lands in a review queue, never on the timeline. A reviewer
  unlocks the password-gated **`/review`** page (one shared `ADMIN_PASSWORD`, no
  accounts) to **approve or reject** suggestions singly or all at once; approving
  creates the real event. The same unlock reveals **+ Add / Edit / Delete / CSV
  import / Trash / ✓ Review** in the main app. Security is real, not cosmetic:
  **every mutating API route checks the password server-side** (constant-time), so
  the tools can't be bypassed with a raw request. `/csv-format` documents the exact
  CSV/JSON schema (generated from the app's own taxonomy) for humans and AI agents.
  Deletes are never final — a **Trash** drawer (restore or purge) plus an **Undo**
  toast, the same for removing threads.
- **Lanes adapt to the view.** A lane hides once you've scrolled past all its events
  (Earth & Life disappears in recorded history), while **Cosmos always stays** —
  the sky keeps happening, so it carries astronomical events across all of time
  (supernovae SN 185/1054/1572/1604, the CMB, the first exoplanet, LIGO, the first
  black-hole image).
- **Bulk CSV.** Import many events *or connections* at once via the **CSV** dialog
  (Events/Connections tabs, with a live validation preview that flags bad rows —
  unknown lanes, missing event titles — before importing), export the current set,
  or grab a template. Connections reference events by title.
- **Shareable links.** **Share** copies a permalink that encodes the exact view —
  time window, cursor year, timeline/map, category filters, threads, and selection —
  in the URL hash, so a link reopens precisely where you left off.
- **A rich, sourced dataset.** ~460 events span the Big Bang to today across every
  region and category, and **almost all carry a Wikipedia image and a cited source**
  out of the box. Coverage is baked offline: `npm run seed:enrich` resolves each
  event to its Wikipedia article (in batches, via the MediaWiki API), captures a
  thumbnail + canonical page URL, and writes a static `db/enrichment.json` that the
  seed merges in — so `npm run seed` and CI never hit the network. Events are also
  woven together with ~80 cause-and-effect **threads**.
- **Wikipedia enrichment (in-app).** In the event form, **✨ Wikipedia** fills an empty
  description, image, and source from the matching article; an event with no image
  gets a one-click **✨ Enrich** in its detail panel.
- **Search — lexical *and* semantic.** A header search box lights up matching events
  on the timeline **and** the map — everything else dims, story-style — with a live
  match count. Substring matches are instant (toggle **names only** vs **names +
  descriptions**); a debounced **semantic layer** then merges in conceptual matches —
  "rome" finds the Roman Republic, "naval battle" finds Salamis, "disease outbreak"
  finds the Black Death. Semantics run fully **locally**: `npm run seed:embed` bakes
  a MiniLM embedding per event into `db/embeddings.json` and caches the model in
  `.model-cache/` (~23 MB, one download); `/api/search` then embeds queries offline
  in ~40 ms. No model? Search quietly stays lexical. Matches surface even when
  semantic zoom would hide them — and a matched hidden child (D-Day inside a
  collapsed WWII) also **glows its parent composite**. Esc clears.
- **A real phone experience.** On touch screens the timeline **pans with one finger
  and zooms with a pinch**; a floating **▭ Select** chip arms the range-select brush
  for one drag. The lane gutter slims down with abbreviated names, filters and era
  presets become swipeable chip rows, search/Share/Threads stay reachable, and the
  info panel turns into a **peek ↔ expand bottom sheet** so the canvas keeps most of
  the screen. Desktop interactions are unchanged.
- Category filters, keyboard pan/zoom, reduced-motion support, and a dark cosmic theme.

## Stack

Next.js (App Router) · TypeScript · Tailwind · Canvas 2D rendering · d3-geo +
world-atlas for the map · PostgreSQL via `pg`.

## Running locally (clone → running app in ~2 minutes)

**Requires Node 22+** (Node 24 is what `.nvmrc` pins for local dev). Needs a local
PostgreSQL server.

```bash
git clone https://github.com/<you>/everything-everywhere.git
cd everything-everywhere
nvm use                    # picks up .nvmrc (Node 24); Node 22+ also works
cp .env.example .env.local # then edit the values (see below)
createdb whole_history     # a local Postgres database
npm install
npm run seed               # populates the DB — ~460 events, threads, polities, stories
npm run dev                # → http://localhost:3800 (port registry: dotfiles/PORTS.md)
```

`npm run seed` is fully **offline and self-contained**: the event images and
citations are baked into `db/enrichment.json` (committed), so a fresh clone gets the
complete, enriched dataset with no API calls. Re-run it any time to reset the DB to
the seed.

Fill in `.env.local` (copied from `.env.example`):

```
DATABASE_URL="postgresql://<user>@localhost:5432/whole_history"
# The one shared secret for /review and all editing. Any value works locally.
ADMIN_PASSWORD="dev-admin"
```

Unlock the editor/reviewer tools by visiting **`/review`** and entering that password
(then + Add, Edit, Delete, CSV import, Trash, and the review queue appear in the app).

### Enabling semantic search locally (optional)

Search is instant **lexical** (substring) matching out of the box — no setup. The
**semantic** layer ("rome" → Roman events, "naval battle" → Salamis) additionally
runs a small sentence-embedding model (MiniLM, ~23 MB) **entirely on your machine**.
Two steps to turn it on:

```bash
npm run seed:embed         # downloads the model once → .model-cache/, embeds every
                           # event → db/embeddings.json (already committed, so this
                           # mainly (re)fetches the model)
echo 'ENABLE_SEMANTIC="1"' >> .env.local
npm run dev                # restart — /api/search now serves semantic matches
```

It stays local because the model has to run at query time; that's impractical on
serverless hosts, so production deploys just use lexical search (see below).
`npm run seed:enrich` re-bakes images/citations from Wikipedia if you add events.

## Deploying (Vercel, to share with friends)

The app is a standard Next.js server + Postgres. On Vercel:

1. Push to GitHub and **Import** the repo in Vercel (framework auto-detects as Next.js).
2. Provision a hosted Postgres (Neon / Supabase / Vercel Postgres). Use its **pooled**
   connection string — serverless functions open many short-lived connections.
3. Set **Environment Variables**:
   - `DATABASE_URL` — the pooled Postgres URL.
   - `ADMIN_PASSWORD` — **the** secret. Whoever has it can approve suggestions and edit
     the timeline at `/review`; everyone else can only *suggest* events (single or bulk
     CSV) into the review queue. No user accounts. **Choose a strong value.**
   - *(Leave `ENABLE_SEMANTIC` unset.)* Semantic search needs the embedding model at
     runtime, which isn't practical on serverless — the app automatically falls back to
     lexical search, so this is expected, not a bug.
4. Seed the hosted DB once (point `DATABASE_URL` at it and run `npm run seed`, or run the
   SQL/seed from any machine).

Deploy, share the root URL, and keep `/review` + the password to yourself. Node version
is pinned to `22.x` via `package.json` `engines` for Vercel compatibility.

## Tests

Four tiers:

```bash
npm test                   # unit + component (Vitest) — no DB, fast
npm run test:watch
npm run test:integration   # DB + API route handlers (Vitest), hits local Postgres
npm run test:e2e           # full app in a real browser (Playwright)
```

Everything runs in CI on push/PR via `.github/workflows/ci.yml` (Node 24, a Postgres
service, seed → unit/component → integration → build → e2e).

**Unit** (node, 54) — the deep-time scale, CSV parse/serialize for events and
connections, event validation, permalink encode/decode, and taxonomy invariants.

**Component** (jsdom + React Testing Library, 29) — render + interaction for the
presentational pieces: `Toast`, `YearSlice` (proximity window, category filtering,
selection), `DetailPanel` (connections, edit/delete/enrich/link callbacks), and the
`AddEventModal` / `ConnectModal` forms with `fetch` mocked (create vs. edit, POST vs.
PATCH, Wikipedia enrichment, error surfacing). The canvas views (`Timeline`,
`WorldMap`) aren't unit-rendered — they're covered by the browser end-to-end checks.

**Integration** (22) — the real data layer and API route handlers against the local
`whole_history` database: full event CRUD, soft-delete/restore, bulk import,
connection visibility when endpoints are deleted, title→id resolution, and HTTP
status contracts. Rows use an `__itest_` prefix and are cleaned up, leaving the seed
data untouched.

**End-to-end** (Playwright, 14) — drive the running app in Chromium: the canvas
timeline paints and opens on the year-1500 slice, preset navigation, timeline↔map
toggle, category filtering; the full add → edit → delete → **undo** flow; Trash
restore and delete-forever; CSV import of both events and connections (real file
uploads) plus the validation preview; the permalink round-trip and Share; and
enrichment (the `/api/enrich` call is route-mocked so the suite never needs the
network). e2e rows use an `__e2e_` prefix and are cleaned up after each test. Run
`npx playwright test --ui` to watch them, or `npx playwright show-report` after a run.

## Project layout

| Path | Purpose |
|------|---------|
| `src/lib/timescale.ts` | Deep-time ↔ pixel math, tick generation, era bands |
| `src/lib/taxonomy.ts` | Lanes, categories, the `HistoryEvent` and `Polity` types |
| `src/lib/laneLayout.ts` | Continent → polity sub-row layout (expandable lanes) |
| `src/lib/db.ts` | Postgres access (`pg` pool) |
| `src/components/Timeline.tsx` | The zoomable canvas swimlane view |
| `src/components/WorldMap.tsx` | Full world map canvas (with paleogeography) |
| `src/components/YearSlice.tsx` | "Around the world in year X" panel |
| `src/components/HistoryExplorer.tsx` | Top-level state & layout |
| `src/app/api/events` | GET all / POST new; `[id]` PATCH-edit / DELETE (soft or `?hard`); `bulk` CSV import |
| `src/app/api/connections` | GET / POST; `[id]` DELETE / restore; `bulk` CSV import |
| `src/app/api/trash` | GET soft-deleted events |
| `src/app/api/enrich` | GET Wikipedia summary (image, extract, page URL) for a title |
| `src/lib/csv.ts`, `src/lib/validateEvent.ts`, `src/lib/urlState.ts` | CSV parse/serialize; event validation; permalink encode/decode |
| `db/schema.sql`, `db/seed.ts` | Schema and seed data (events + connections) |
| `db/enrich-seed.ts`, `db/enrichment.json` | Offline Wikipedia enrichment generator + its baked output (images/sources) |

## Ideas for later

- Moderation and user accounts (who added/edited what).
- Batch-enrich every event missing an image.
- Fuzzy title matching for connection imports (currently exact-match).
- Component/integration tests to complement the unit tests.
