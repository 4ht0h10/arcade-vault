// Server-only reads of the game catalog (public.games).
// Kept apart from lib/games.ts so Client Components can import its types and
// CATS without pulling "use cache" functions into the browser bundle.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/database.types";
import type { Game, GameCategory, GameColor, GameEngine } from "@/lib/games";

// The only place that maps snake_case rows to Game. The check constraints in
// supabase/migrations/0001_games.sql guarantee the narrowed string unions.
function toGame(row: Tables<"games">): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short_description,
    long: row.long_description,
    cat: row.category as GameCategory,
    cover: row.cover,
    color: row.color as GameColor,
    best: row.best,
    plays: row.plays,
    engine: (row.engine ?? undefined) as GameEngine | undefined,
  };
}

// Throws on a Supabase error so app/error.tsx can show the offline screen.
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("games")
    .select("*")
    .order("position", { ascending: true });
  if (error) throw new Error(`No se pudo leer el catálogo: ${error.message}`);
  return data.map(toGame);
}

export async function getGame(id: string): Promise<Game | undefined> {
  const games = await getGames();
  return games.find((g) => g.id === id);
}
