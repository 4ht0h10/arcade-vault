import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { LoadingScreen } from "@/components/loading-screen";
import { getGame, getGames } from "@/lib/games-data";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

// params is URL data: reading it outside Suspense would tie the shared App Shell to one URL
export default function GamePlayerPage({ params }: PageProps<"/games/[id]/play">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <GamePlayerScreen params={params} />
    </Suspense>
  );
}

async function GamePlayerScreen({ params }: Pick<PageProps<"/games/[id]/play">, "params">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
