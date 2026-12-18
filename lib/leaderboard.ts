// Client-safe leaderboard row shape and mapping, shared by the server reads
// (lib/scores.ts) and the browser query for "TU MEJOR MARCA".

import type { Tables } from "@/lib/supabase/database.types";

export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // dd/mm/aaaa (UTC)
};

const DATE_FMT = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

// The view marks every column nullable; rows from scores never are, but
// drop any incomplete row instead of rendering "null".
export function toLeaderboardRow(
  row: Pick<Tables<"leaderboard">, "rank" | "name" | "score" | "created_at">,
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
