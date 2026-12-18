// Server-only reads of the leaderboard view (best score per name and game).
// Row shape and mapping live in lib/leaderboard.ts (client-safe).

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { toLeaderboardRow, type LeaderboardRow } from "@/lib/leaderboard";

export type { LeaderboardRow };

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
