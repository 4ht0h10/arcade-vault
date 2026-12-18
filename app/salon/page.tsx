import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/games-data";
import { getLeaderboard, type LeaderboardRow } from "@/lib/scores";

export default async function HallOfFamePage() {
  const games = await getGames();
  const boards = await Promise.all(games.map((g) => getLeaderboard(g.id, 12)));
  const leaderboards: Record<string, LeaderboardRow[]> = Object.fromEntries(
    games.map((g, i) => [g.id, boards[i]]),
  );
  return <HallOfFame games={games} leaderboards={leaderboards} />;
}
