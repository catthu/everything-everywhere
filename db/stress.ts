// Insert N synthetic events to stress-test rendering, then (with --clean) remove them.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Pool } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
for (const f of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(join(__dirname, "..", f), "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/i);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
}

const LANES = ["cosmos","earth","africa","europe","westasia","southasia","eastasia","seasia","americas","global"];
const CATS = ["cosmic","nature","biology","politics","war","science","culture","religion","economy","exploration"];
const N = Number(process.argv[2] ?? 3000);
const clean = process.argv.includes("--clean");

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  if (clean) {
    const r = await pool.query("DELETE FROM events WHERE title LIKE 'STRESS %'");
    console.log(`Removed ${r.rowCount} stress events.`);
    await pool.end();
    return;
  }

  // deterministic pseudo-random
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  // batch inserts to keep parameter counts under Postgres limits
  const BATCH = 500;
  let inserted = 0;
  for (let base = 0; base < N; base += BATCH) {
    const values: string[] = [];
    const params: (string | number)[] = [];
    let i = 0;
    for (let n = base; n < Math.min(base + BATCH, N); n++) {
      const ya = Math.pow(10, rnd() * 10.1); // 1 .. ~13.8e9 years ago
      const year = 2026 - ya;
      const lane = LANES[Math.floor(rnd() * LANES.length)];
      const cat = CATS[Math.floor(rnd() * CATS.length)];
      const imp = 1 + Math.floor(rnd() * 5);
      params.push(`STRESS ${n}`, "", year, lane, cat, imp);
      values.push(`($${i + 1},$${i + 2},$${i + 3},$${i + 4},$${i + 5},$${i + 6})`);
      i += 6;
    }
    await pool.query(
      `INSERT INTO events (title, description, year_start, lane, category, importance) VALUES ${values.join(",")}`,
      params,
    );
    inserted += values.length;
  }
  const { rows } = await pool.query("SELECT count(*) FROM events");
  console.log(`Inserted ${inserted} stress events. Total now ${rows[0].count}.`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
