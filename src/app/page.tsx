import HistoryExplorer from "@/components/HistoryExplorer";
import {
  getAllEvents,
  getAllConnections,
  getAllPolities,
  getAllStories,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [events, connections, polities, stories] = await Promise.all([
    getAllEvents(),
    getAllConnections(),
    getAllPolities(),
    getAllStories(),
  ]);
  return (
    <HistoryExplorer
      initialEvents={events}
      initialConnections={connections}
      initialPolities={polities}
      initialStories={stories}
      paperEnabled={!!process.env.ANTHROPIC_API_KEY}
    />
  );
}
