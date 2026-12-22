import type { BoardData, Kind, Metrics, Phase, TestStatus } from "../api";

/** Every exercise works like this. It has no screen code, so it can be tested alone (tests/exercises.test.ts). */
export interface Exercise {
  kind: Kind;
  source: "/data" | "/test/status"; // where its measurements come from
  phase: Phase;
  left: number; // seconds
  score: number;
  start(now: number): void;
  data(answer: BoardData | TestStatus | null, now: number): void; // a new answer of the server. null = no answer. now in ms
  metrics(): Metrics | null; // the result. null = the server saves it
}

/** Is the patient on the board, and are all 4 sensors working? */
export const standing = (d: BoardData | null): d is BoardData & { cop: [number, number] } =>
  !!d && d.age <= 2 && d.on_board && !!d.cop && d.cells.every((c) => c.status === "ok");

export const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / Math.max(1, list.length);
