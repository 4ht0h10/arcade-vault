"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import {
  createAsteroids,
  type AsteroidsEngine,
  type AsteroidsSnapshot,
} from "@/lib/engines/asteroids";

type AsteroidsScreenProps = {
  paused: boolean;
  over: boolean;
  runId: number; // changes on "JUGAR DE NUEVO" → engine.restart()
  onChange: (snapshot: AsteroidsSnapshot) => void;
  onGameOver: (score: number) => void;
};

// 800×600 world; the backing store is multiplied by devicePixelRatio so it stays sharp when CSS scales it.
function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(800 * dpr);
  canvas.height = Math.round(600 * dpr);
}

export function AsteroidsScreen({
  paused,
  over,
  runId,
  onChange,
  onGameOver,
}: AsteroidsScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine | null>(null);
  const handleChange = useEffectEvent(onChange);
  const handleGameOver = useEffectEvent(onGameOver);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    fitCanvas(canvas);
    const engine = createAsteroids(canvas, {
      onChange: (snapshot) => handleChange(snapshot),
      onGameOver: (score) => handleGameOver(score),
    });
    engineRef.current = engine;
    // DPR changes with browser zoom or moving between screens. Resizing clears the canvas, so only when needed.
    const onResize = () => {
      if (canvas.width !== Math.round(800 * (window.devicePixelRatio || 1)))
        fitCanvas(canvas);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (paused) engineRef.current?.pause();
    else engineRef.current?.resume();
  }, [paused]);

  useEffect(() => {
    if (over) engineRef.current?.stop();
  }, [over]);

  // Skip the first run: the engine already starts fresh on mount.
  const lastRunId = useRef(runId);
  useEffect(() => {
    if (runId === lastRunId.current) return;
    lastRunId.current = runId;
    engineRef.current?.restart();
  }, [runId]);

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={800}
      height={600}
      aria-label="Asteroids"
    />
  );
}
