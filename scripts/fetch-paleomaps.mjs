// Fetch real paleocoastlines from the GPlates web service, simplify them, and
// bake them into src/data/paleomaps.json so the map can show era-appropriate
// geography (Pangaea and its breakup) without a runtime network call.
import { writeFileSync, mkdirSync } from "node:fs";

const MODEL = "MERDITH2021"; // covers 0–1000 Ma
// Representative ages (Ma): Rodinia/Neoproterozoic → Cambrian → assembling Pangaea
// → peak → rifting → Cretaceous drift → near-modern.
const AGES = [1000, 800, 650, 500, 350, 250, 170, 100, 50];

const round = (n) => Math.round(n); // integer degrees — this is a world-scale backdrop

// Simplify a single ring: round to integer degrees, drop consecutive dupes.
function simplifyRing(ring) {
  const out = [];
  let last = null;
  for (const [x, y] of ring) {
    const rx = round(x), ry = round(y);
    if (last && last[0] === rx && last[1] === ry) continue;
    out.push([rx, ry]);
    last = [rx, ry];
  }
  return out;
}

// Flatten all coastline features into big rings; keep only the largest ~50.
function simplifyCollection(features) {
  const rings = [];
  for (const f of features) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const outer = poly[0];
      if (!outer || outer.length < 40) continue; // skip small fragments
      const r = simplifyRing(outer);
      if (r.length >= 10) rings.push(r);
    }
  }
  rings.sort((a, b) => b.length - a.length);
  const kept = rings.slice(0, 50);
  return {
    type: "FeatureCollection",
    features: [{ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: kept.map((r) => [r]) } }],
  };
}

async function fetchAge(age) {
  const url = `https://gws.gplates.org/reconstruct/coastlines/?time=${age}&model=${MODEL}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`age ${age}: HTTP ${res.status}`);
  const fc = await res.json();
  return simplifyCollection(fc.features ?? []);
}

const out = {};
for (const age of AGES) {
  const fc = await fetchAge(age);
  out[age] = fc;
  const rings = fc.features[0].geometry.coordinates.length;
  const kb = Math.round(JSON.stringify(fc).length / 1024);
  console.log(`  ${age} Ma → ${rings} landmasses, ${kb} KB`);
}

mkdirSync("src/data", { recursive: true });
const path = "src/data/paleomaps.json";
writeFileSync(path, JSON.stringify(out));
const totalKb = Math.round(JSON.stringify(out).length / 1024);
console.log(`Wrote ${path} — ${AGES.length} ages, ${totalKb} KB total`);
