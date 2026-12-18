"use client";

import { useEffect, useReducer, useState, useTransition } from "react";
import Link from "next/link";
import type { Game } from "@/lib/games";
import type {
  AsteroidsSnapshot,
  AsteroidsState,
} from "@/lib/engines/asteroids";
import { saveScore } from "@/lib/score-actions";
import { useSession } from "@/components/session-provider";
import { AsteroidsScreen } from "@/components/asteroids-screen";

type Run = {
  score: number;
  lives: number;
  level: number;
  paused: boolean;
  over: boolean;
  saved: boolean;
  // Real engines only
  engineState: AsteroidsState;
  tripleShot: number;
  runId: number;
};
type RunAction =
  | { type: "tick"; points: number }
  | { type: "sync"; snapshot: AsteroidsSnapshot }
  | { type: "togglePause" }
  | { type: "pause" }
  | { type: "end" }
  | { type: "saved" }
  | { type: "restart" };

const NEW_RUN: Run = {
  score: 0,
  lives: 3,
  level: 1,
  paused: false,
  over: false,
  saved: false,
  engineState: "ready",
  tripleShot: 0,
  runId: 0,
};

function runReducer(run: Run, action: RunAction): Run {
  switch (action.type) {
    case "tick": {
      const score = run.score + action.points;
      // Same rule as the template: level up when the score lands just past a multiple of 2500.
      const level = score % 2500 < 100 ? run.level + 1 : run.level;
      return { ...run, score, level };
    }
    case "sync": {
      // The engine owns score, lives and level; pause stays with the platform.
      const { state, score, lives, level, tripleShot } = action.snapshot;
      return { ...run, engineState: state, score, lives, level, tripleShot };
    }
    case "togglePause":
      return { ...run, paused: !run.paused };
    case "pause":
      return { ...run, paused: true };
    case "end":
      return { ...run, over: true };
    case "saved":
      return { ...run, saved: true };
    case "restart":
      return { ...NEW_RUN, runId: run.runId + 1 };
  }
}

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const [run, dispatch] = useReducer(runReducer, NEW_RUN);
  // null until the player edits it, so the session name shows once it loads.
  const [editedName, setEditedName] = useState<string | null>(null);
  const name = editedName ?? user?.name ?? "INVITADO";

  useEffect(() => {
    if (game.engine || run.over || run.paused) return;
    const t = setInterval(
      () =>
        dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) }),
      220,
    );
    return () => clearInterval(t);
  }, [game.engine, run.over, run.paused]);

  // Real engines: P / Escape pause, and hiding the tab pauses. Resuming is never automatic.
  useEffect(() => {
    if (!game.engine || run.over) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      )
        return;
      if (e.code === "KeyP") dispatch({ type: "togglePause" });
      else if (e.code === "Escape") dispatch({ type: "pause" });
    };
    const onVisibility = () => {
      if (document.hidden) dispatch({ type: "pause" });
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [game.engine, run.over]);

  // Last failed save, cleared on retry and on a new run. Only games with an engine save.
  const [saveError, setSaveError] = useState<"invalid" | "error" | null>(null);
  const [saving, startSaving] = useTransition();

  const onSave = () => {
    setSaveError(null);
    startSaving(async () => {
      try {
        const result = await saveScore({
          gameId: game.id,
          score: run.score,
          name,
        });
        if (result.status === "saved") dispatch({ type: "saved" });
        else setSaveError(result.status);
      } catch {
        // Network failure reaching the Server Action.
        setSaveError("error");
      }
    });
  };

  const restart = () => {
    setSaveError(null);
    dispatch({ type: "restart" });
  };

  return (
    <div className={"av-player fade-in" + (game.engine ? " has-engine" : "")}>
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink!">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{run.score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(run.lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(run.level).padStart(2, "0")}</div>
          </div>
          {game.engine && (
            <div className="hud-stat">
              <div className="l">Disparo</div>
              <div className="v">
                {run.tripleShot > 0
                  ? `3X · ${run.tripleShot.toFixed(1)}s`
                  : "—"}
              </div>
            </div>
          )}
        </div>
        <div className="hud-actions">
          <button
            className="btn yellow"
            onClick={() => dispatch({ type: "togglePause" })}
          >
            {run.paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            className="btn magenta"
            onClick={() => dispatch({ type: "end" })}
          >
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {game.engine === "asteroids" ? (
            <AsteroidsScreen
              paused={run.paused}
              over={run.over}
              runId={run.runId}
              onChange={(snapshot) => dispatch({ type: "sync", snapshot })}
              onGameOver={() => dispatch({ type: "end" })}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {game.engine &&
            run.engineState === "ready" &&
            !run.paused &&
            !run.over && (
              <div className="crt-content crt-start z-5">
                <div>
                  <div className="pixel neon-cyan text-[18px] sm:text-[22px]">
                    PULSA ESPACIO PARA EMPEZAR
                  </div>
                  <div className="crt-start-keys mono">
                    ← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA
                  </div>
                </div>
              </div>
            )}
          {run.paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {run.over && (
        <div className="modal-bd">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
          >
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{run.score.toLocaleString("es-ES")}</div>
            {!game.engine ? (
              <div className="save-demo">
                DEMO · ESTE JUEGO AÚN NO GUARDA PUNTUACIONES
              </div>
            ) : !run.saved ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setEditedName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                    aria-label="Tus iniciales"
                    aria-invalid={saveError === "invalid"}
                    aria-describedby={saveError ? "save-msg" : undefined}
                    disabled={saving}
                  />
                  <button
                    className="btn yellow"
                    onClick={onSave}
                    disabled={saving}
                    aria-busy={saving}
                  >
                    {saving ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveError && !saving && (
                  <div id="save-msg" role="alert" className="save-msg">
                    {saveError === "invalid" ? (
                      <>
                        INICIALES NO VÁLIDAS ·{" "}
                        <span className="whitespace-nowrap">A-Z 0-9 _</span>
                      </>
                    ) : (
                      "NO SE PUDO GUARDAR · REINTENTA"
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart} disabled={saving}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
