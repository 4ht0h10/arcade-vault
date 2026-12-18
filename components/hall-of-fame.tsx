"use client";

import { useState } from "react";
import Link from "next/link";
import type { Game } from "@/lib/games";
import type { LeaderboardRow } from "@/lib/scores";

const TOP_CLASS = [" top1", " top2", " top3"];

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
  const [tab, setTab] = useState(games[0].id);
  const rows = leaderboards[tab] ?? [];
  const [first, second, third] = rows;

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
      </div>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
