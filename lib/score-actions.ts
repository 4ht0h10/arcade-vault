"use server";

import { updateTag } from "next/cache";
import { getGame } from "@/lib/games-data";
import { createClient } from "@/lib/supabase/server";

export type SaveScoreInput = { gameId: string; score: number; name: string };
export type SaveScoreResult =
  { status: "saved" } | { status: "invalid" } | { status: "error" };

// Same rules as the check constraints in supabase/migrations/0002_scores.sql.
const NAME_RE = /^[A-Z0-9_]{1,10}$/;
const MAX_SCORE = 9_999_999;

// Saves a finished run. Never throws: the modal maps each status to a message.
export async function saveScore(
  input: SaveScoreInput,
): Promise<SaveScoreResult> {
  const { gameId, score, name } = input ?? {};
  if (typeof name !== "string" || !NAME_RE.test(name))
    return { status: "invalid" };
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > MAX_SCORE
  ) {
    return { status: "invalid" };
  }

  try {
    // Only games with a real engine keep scores (RLS enforces it too).
    const game = typeof gameId === "string" ? await getGame(gameId) : undefined;
    if (!game?.engine) return { status: "invalid" };

    const supabase = await createClient();
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: game.id, name, score });
    if (error) {
      console.error("saveScore insert failed:", error.message);
      return { status: "error" };
    }
  } catch (err) {
    console.error("saveScore failed:", err);
    return { status: "error" };
  }

  // Read-your-own-writes: the leaderboard shows the new score on the next render.
  updateTag("scores");
  return { status: "saved" };
}
