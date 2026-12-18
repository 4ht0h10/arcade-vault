"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

// Test-card bars in the Vault palette: the "no signal" image of a CRT.
const BARS = [
  "bg-ink",
  "bg-yellow",
  "bg-cyan",
  "bg-green",
  "bg-magenta",
  "bg-bg-3",
  "bg-ink-faint",
];

// Shown when reading the catalog or the leaderboard from Supabase fails.
// Next 16 passes `retry` (not `reset`): it re-fetches and re-renders the segment.
export default function VaultOffline({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error &&
    "digest" in error &&
    typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <div className="fade-in mx-auto flex max-w-[560px] flex-col items-center px-5 pt-12 pb-20 text-center">
      <div className="crt w-full">
        <div className="crt-screen">
          <div
            aria-hidden="true"
            className="absolute inset-0 grid grid-cols-7 opacity-70"
          >
            {BARS.map((bar) => (
              <div key={bar} className={bar} />
            ))}
          </div>
          <div className="crt-content">
            <div className="pixel border-2 border-magenta bg-black/85 px-4 py-3 text-[clamp(12px,3.6vw,22px)] whitespace-nowrap sm:px-5 sm:py-4 text-magenta [text-shadow:0_0_8px_rgba(255,0,110,0.7)]">
              FUERA DE LÍNEA{" "}
              <span className="blink motion-reduce:animate-none!">_</span>
            </div>
          </div>
        </div>
        <div className="crt-bottom gap-4">
          <span className="led shrink-0 before:bg-magenta! before:shadow-[0_0_6px_var(--magenta)]!">
            SIN CONEXIÓN
          </span>
          <span className="min-w-0 truncate">
            {digest ? `CÓDIGO ${digest}` : "CANAL VAULT"}
          </span>
        </div>
      </div>

      <h1 className="pixel neon-cyan mt-10 mb-0 text-[clamp(14px,2.4vw,18px)] tracking-[0.08em]">
        VAULT FUERA DE LÍNEA
      </h1>
      <p className="mt-4 mb-0 max-w-[44ch] text-ink-dim">
        No se pudo conectar con el servidor de juegos, así que el catálogo y los
        rankings no se han cargado. Comprueba tu conexión y vuelve a intentarlo.
      </p>
      <button type="button" onClick={() => retry()} className="btn lg mt-8">
        REINTENTAR
      </button>
    </div>
  );
}
