// Server-only reads of the leaderboard view (best score per name and game).
// Client Components may `import type { LeaderboardRow }` (erased at build).

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/database.types";

export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // dd/mm/aaaa
};

const DATE_FMT = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

// The view marks every column nullable; rows from scores never are, but
// drop any incomplete row instead of rendering "null".
function toLeaderboardRow(
  row: Tables<"leaderboard">,
): LeaderboardRow | null {
  if (
    row.rank === null ||
    row.name === null ||
    row.score === null ||
    row.created_at === null
  )
    return null;
  return {
    rank: row.rank,
    name: row.name,
    score: row.score,
    date: DATE_FMT.format(new Date(row.created_at)),
  };
}

// Throws on a Supabase error so app/error.tsx can show the offline screen.
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<LeaderboardRow[]> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("*")
    .eq("game_id", gameId)
    .order("rank", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`No se pudo leer el ranking: ${error.message}`);
  return data
    .map(toLeaderboardRow)
    .filter((r): r is LeaderboardRow => r !== null);
}
