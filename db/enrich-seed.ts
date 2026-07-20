// One-off generator: fetch a Wikipedia image + canonical source URL for every
// seed event and bake the results into db/enrichment.json. Run it manually with
// `npm run seed:enrich` whenever the event list changes. The seed then reads the
// baked JSON so `npm run seed` (and CI) never touch the network.
//
// Uses the MediaWiki Action API in batches of up to 50 titles per request (a few
// requests total, instead of one per event) so Wikipedia doesn't rate-limit us.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { EVENTS, type Seed } from "./seed";

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = "WholeHistoryTimeline/1.0 (educational project; seed enrichment)";
const API = "https://en.wikipedia.org/w/api.php";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Curated article slugs for events whose title differs from the Wikipedia article
// (mostly the original descriptive seed titles). Kept here so the data files stay clean.
const WIKI_OVERRIDES: Record<string, string> = {
  "First Stars Ignite": "Stellar_population",
  "Milky Way Forms": "Milky_Way",
  "Solar System Forms": "Formation_and_evolution_of_the_Solar_System",
  "The Moon Forms": "Giant-impact_hypothesis",
  "Supernova SN 185": "SN_185",
  "Crab Nebula Supernova (SN 1054)": "SN_1054",
  "Tycho's Supernova (SN 1572)": "SN_1572",
  "Kepler's Supernova (SN 1604)": "SN_1604",
  "Halley's Comet Predicted": "Halley's_Comet",
  "Cosmic Microwave Background Found": "Cosmic_microwave_background",
  "First Exoplanet Discovered": "51_Pegasi_b",
  "Gravitational Waves Detected": "First_observation_of_gravitational_waves",
  "First Image of a Black Hole": "Messier_87",
  "Earth Forms": "History_of_Earth",
  "Photosynthesis Begins": "Photosynthesis",
  "Complex Cells (Eukaryotes)": "Eukaryote",
  "Plants Colonize Land": "Embryophyte",
  "Permian Mass Extinction": "Permian–Triassic_extinction_event",
  "Age of Dinosaurs Begins": "Mesozoic",
  "First Flowering Plants": "Flowering_plant",
  "Dinosaur Extinction": "Cretaceous–Paleogene_extinction_event",
  "First Primates": "Primate",
  "Hominins Diverge": "Hominini",
  "Control of Fire": "Control_of_fire_by_early_humans",
  "Homo sapiens Appears": "Homo_sapiens",
  "Cave Art at Lascaux": "Lascaux",
  "First Cities: Uruk": "Uruk",
  "Cuneiform Writing": "Cuneiform",
  "Egypt Unified": "Early_Dynastic_Period_(Egypt)",
  "Norte Chico Civilization": "Norte_Chico_civilization",
  "Stonehenge Built": "Stonehenge",
  "Xia & Chinese Civilization": "Xia_dynasty",
  "Olmec Civilization": "Olmecs",
  "Carthage Founded": "Carthage",
  "Homer's Epics": "Homer",
  "Roman Republic Founded": "Roman_Republic",
  "Maurya Empire & Ashoka": "Maurya_Empire",
  "Classic Maya Civilization": "Maya_civilization",
  "Qin Unifies China": "Qin_dynasty",
  "Silk Road Opens": "Silk_Road",
  "Invention of Paper": "History_of_paper",
  "Gupta Golden Age": "Gupta_Empire",
  "Fall of Western Rome": "Fall_of_the_Western_Roman_Empire",
  "Gunpowder Invented": "Gunpowder",
  "Song Dynasty & Printing": "Song_dynasty",
  "The Crusades Begin": "First_Crusade",
  "Easter Island Moai": "Moai",
  "Māori Settle New Zealand": "Māori_people",
  "Ottoman Empire Founded": "Ottoman_Empire",
  "Aztec Tenochtitlan Founded": "Tenochtitlan",
  "Mali Empire & Mansa Musa": "Mansa_Musa",
  "Timbuktu Scholarship": "Timbuktu",
  "Zheng He's Voyages": "Zheng_He",
  "Gutenberg's Printing Press": "Printing_press",
  "Hangul Created": "Hangul",
  "Columbus Reaches America": "Voyages_of_Christopher_Columbus",
  "Fall of the Inca Empire": "Spanish_conquest_of_the_Inca_Empire",
  "Taj Mahal Built": "Taj_Mahal",
  "Cook Charts the Pacific": "James_Cook",
  "Darwin's Origin of Species": "On_the_Origin_of_Species",
  "Suez Canal Opens": "Suez_Canal",
  "Powered Flight": "Wright_Flyer",
  "United Nations Founded": "United_Nations",
  "State of Israel Founded": "Israeli_Declaration_of_Independence",
  "Space Age Begins": "Sputnik_1",
  "African Independence Wave": "Decolonisation_of_Africa",
  "The Internet (ARPANET)": "ARPANET",
  "Vietnam War Ends": "Fall_of_Saigon",
  "Human Genome Sequenced": "Human_Genome_Project",
  "The Smartphone Era": "Smartphone",
  "Napoleon's Coup": "Coup_of_18_Brumaire",
  "Watt's Steam Engine": "Watt_steam_engine",
  "First Public Railway": "Stockton_and_Darlington_Railway",
  "The Factory System": "Factory_system",
  "Pax Romana Begins": "Pax_Romana",
  "Colosseum Completed": "Colosseum",
  "Constantine Converts": "Constantine_the_Great_and_Christianity",
  "Invention of Coinage": "History_of_coins",
};

type Enriched = { imageUrl: string | null; sourceUrl: string | null; matched: string };

interface QueryResponse {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: Record<
      string,
      { title?: string; missing?: string; thumbnail?: { source?: string }; fullurl?: string }
    >;
  };
}

async function getJson(url: string): Promise<QueryResponse | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, accept: "application/json" } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await sleep(800 * 2 ** attempt);
      continue;
    }
    return null;
  }
  return null;
}

const chunk = <T,>(arr: T[], n: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

// Resolve a batch of query titles → their page image/url, keyed by the ORIGINAL query.
async function batch(queries: string[]): Promise<Map<string, Enriched>> {
  const out = new Map<string, Enriched>();
  const url =
    `${API}?action=query&format=json&redirects=1&prop=pageimages%7Cinfo` +
    `&piprop=thumbnail&pithumbsize=480&inprop=url&pilimit=50&titles=` +
    encodeURIComponent(queries.join("|"));
  const data = await getJson(url);
  if (!data?.query?.pages) return out;

  // trace query → normalized → redirect → final page title
  const norm = new Map<string, string>();
  for (const n of data.query.normalized ?? []) norm.set(n.from, n.to);
  const redir = new Map<string, string>();
  for (const r of data.query.redirects ?? []) redir.set(r.from, r.to);
  const pageByTitle = new Map<string, { thumbnail?: { source?: string }; fullurl?: string; missing?: string }>();
  for (const p of Object.values(data.query.pages)) if (p.title) pageByTitle.set(p.title, p);

  for (const q of queries) {
    const resolved = redir.get(norm.get(q) ?? q) ?? norm.get(q) ?? q;
    const page = pageByTitle.get(resolved);
    if (!page || page.missing !== undefined) continue;
    out.set(q, {
      imageUrl: page.thumbnail?.source ?? null,
      sourceUrl: page.fullurl ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(resolved)}`,
      matched: resolved,
    });
  }
  return out;
}

async function main() {
  console.log(`Enriching ${EVENTS.length} events from Wikipedia (batched)…`);
  const queryFor = (e: Seed) => (WIKI_OVERRIDES[e.t] ?? e.wiki ?? e.t).replace(/_/g, " ");
  const result: Record<string, Enriched> = {};

  // pass 1: direct batches on wiki slug / title
  const byQuery = new Map<string, Seed[]>(); // query → events sharing it
  for (const e of EVENTS) {
    const q = queryFor(e);
    (byQuery.get(q) ?? byQuery.set(q, []).get(q)!).push(e);
  }
  const queries = [...byQuery.keys()];
  const batches = chunk(queries, 50);
  for (let i = 0; i < batches.length; i++) {
    const got = await batch(batches[i]);
    for (const [q, enr] of got) for (const e of byQuery.get(q) ?? []) result[e.t] = enr;
    console.log(`  batch ${i + 1}/${batches.length} → ${Object.keys(result).length} matched so far`);
    await sleep(200);
  }

  const ordered: Record<string, Enriched> = {};
  for (const key of Object.keys(result).sort()) ordered[key] = result[key];
  writeFileSync(join(__dirname, "enrichment.json"), JSON.stringify(ordered, null, 2) + "\n");

  const withImg = Object.values(result).filter((r) => r.imageUrl).length;
  const stillMissing = EVENTS.filter((e) => !result[e.t]).map((e) => e.t);
  console.log(
    `\nEnriched ${Object.keys(result).length}/${EVENTS.length} events ` +
      `(${withImg} with images, ${Object.keys(result).length - withImg} article-only).`,
  );
  if (stillMissing.length) {
    console.log(`\nNo match for ${stillMissing.length} — add an explicit \`wiki\` slug:`);
    for (const m of stillMissing.sort()) console.log(`  - ${m}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
