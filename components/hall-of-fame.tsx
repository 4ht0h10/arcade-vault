"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Game } from "@/lib/games";
import { toLeaderboardRow, type LeaderboardRow } from "@/lib/leaderboard";
import { createClient } from "@/lib/supabase/client";
import { useSession } from "@/components/session-provider";

const TOP_CLASS = [" top1", " top2", " top3"];
// Same rule as scores.name: other names can never have a row.
const NAME_RE = /^[A-Z0-9_]{1,10}$/;

// Best score of `name` in `gameId`, read from the browser: the session name
// lives in localStorage (av_user), so the server cannot know it.
// null = no session, invalid name, no score or failed query (row hidden).
function usePlayerBest(gameId: string, name: string | undefined) {
  const key = name && NAME_RE.test(name) ? `${gameId}:${name}` : null;
  const [result, setResult] = useState<{
    key: string;
    row: LeaderboardRow | null;
  } | null>(null);

  useEffect(() => {
    if (!key || !name) return;
    let cancelled = false;
    createClient()
      .from("leaderboard")
      .select("rank, name, score, created_at")
      .eq("game_id", gameId)
      .eq("name", name)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("TU MEJOR MARCA:", error.message);
        setResult({ key, row: data ? toLeaderboardRow(data) : null });
      });
    return () => {
      cancelled = true;
    };
  }, [key, gameId, name]);

  // Ignore a result that belongs to a previous tab or name.
  return key && result?.key === key ? result.row : null;
}

type Props = {
  games: Game[];
  leaderboards: Record<string, LeaderboardRow[]>; // top 12 per game id
};

// One podium place; without a row it shows "—" in name and score.
function PodiumSlot({
  row,
  place,
}: {
  row?: LeaderboardRow;
  place: 1 | 2 | 3;
}) {
  const tone = place === 1 ? "gold" : place === 2 ? "silver" : "bronze";
  return (
    <div className={"podium-slot " + tone}>
      {place === 1 && (
        <div className="pixel text-[9px] tracking-[0.18em] text-gold">
          CAMPEÓN
        </div>
      )}
      <div className={"rank-num" + (place === 1 ? " mt-1 text-[36px]!" : "")}>
        {String(place).padStart(2, "0")}
      </div>
      <div className="name">{row?.name ?? "—"}</div>
      <div className={"score" + (place === 1 ? " text-[20px]!" : "")}>
        {row ? row.score.toLocaleString("es-ES") : "—"}
      </div>
      <div className="date">{row?.date ?? " "}</div>
    </div>
  );
}

export function HallOfFame({ games, leaderboards }: Props) {
  const { user } = useSession();
  const [tab, setTab] = useState(games[0].id);
  const rows = leaderboards[tab] ?? [];
  const [first, second, third] = rows;
  const game = games.find((g) => g.id === tab) ?? games[0];
  const best = usePlayerBest(tab, user?.name);

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot row={second} place={2} />
        <PodiumSlot row={first} place={1} />
        <PodiumSlot row={third} place={3} />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.length === 0 && (
          <div key={tab + "-empty"} className="tr hall-empty">
            SIN PUNTUACIONES TODAVÍA
          </div>
        )}
        {rows.map((r, i) => (
          <div
            key={tab + r.name}
            className={"tr" + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{r.score.toLocaleString("es-ES")}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {best && (
          <>
            <div key={tab + "-you-label"} className="tr you-label">
              ▸ TU MEJOR MARCA EN {game.title}
            </div>
            <div
              key={tab + "-you"}
              className="tr you"
              style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow!">
                #{String(best.rank).padStart(2, "0")}
              </div>
              <div className="pl text-yellow!">{best.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">
                {best.score.toLocaleString("es-ES")}
              </div>
              <div className="dt">{best.date}</div>
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
