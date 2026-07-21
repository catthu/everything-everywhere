import HistoryExplorer from "@/components/HistoryExplorer";
import {
  pool,
  getAllEvents,
  getAllConnections,
  getAllPolities,
  getAllStories,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [events, connections, polities, stories, papersProbe] = await Promise.all([
    getAllEvents(),
    getAllConnections(),
    getAllPolities(),
    getAllStories(),
    pool.query(`SELECT 1 FROM papers LIMIT 1`).catch(() => ({ rows: [] })),
  ]);
  // paper links show where a newsroom key exists OR the archive has issues
  const paperOn = !!process.env.ANTHROPIC_API_KEY || papersProbe.rows.length > 0;
  return (
    <HistoryExplorer
      initialEvents={events}
      initialConnections={connections}
      initialPolities={polities}
      initialStories={stories}
      paperEnabled={paperOn}
    />
  );
}
