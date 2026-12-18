// Game catalog types and client-safe constants.
// Data lives in public.games; server reads are in lib/games-data.ts.

export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";
export type GameEngine = "asteroids";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  best: number;
  plays: string;
  engine?: GameEngine; // absent = mock game
};

export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;
export type CategoryFilter = (typeof CATS)[number];
