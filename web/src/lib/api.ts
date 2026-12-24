// The answers of the Python server (live_demo/server.py), with types. No other file talks to the server directly.

export type Kind = "test" | "game" | "voice";
/** The numbers of one exercise. null = could not be measured */
export type Metrics = Record<string, number | null>;
/** The settings of one exercise, for example { zone: 20, time: 60 } */
export type Level = Record<string, number>;

/** Average of one week. null = no result in this week. */
export type Week = {
  week: string;
  count: number;
  days: number[]; // exercises on each day, Sunday to Saturday
  tests: number;
  steadiness: number | null;
  speed_mm_s: number | null;
  area_mm2: number | null;
  left_leg: number | null;
  circles: number | null;
  reach_left: number | null;
  reach_right: number | null;
  reach_front: number | null;
  reach_back: number | null;
  in_zone: number | null;
  cues: number | null;
};
export type GoalKind = "sessions" | "steadiness" | "circles";
export type Goal = { now: number; target: number; text: string; note: string; done: boolean };
export type Patient = {
  id: string;
  name: string;
  goal: { kind: GoalKind; target: number; note: string } | null;
  difficulty: { game: Level; voice: Level };
};
/** One saved exercise. time = "2026-12-22 14:05" */
export type Saved = { id: string; kind: Kind; time: string; metrics: Metrics; difficulty: Level | null; note: string };

/** GET /api/patient?id= : everything about one patient */
export type Summary = { patient: Patient; weeks: Week[]; goal: Goal | null; sessions: Saved[] }; // the last week is this week

export type Phase = "ready" | "running" | "paused" | "done" | "stopped";
/** What the patient screen tells the therapist screen. page = the open exercise. locked = somebody must press Begin first.
 *  result and stopped = it is over, but still on the screen */
export type Live = { page: Kind | "home"; locked: boolean; phase: Phase | "waiting" | "home" | "result"; left: number; score: number };
/** last = day of the last exercise ("" = none), week = exercises in this week. Only in the list of patients */
export type PatientName = { id: string; name: string; last?: string; week?: number };
/** GET /api/patients : the newest list from Firebase. cloud = off, saved, or the text of an error */
export type Roster = { patients: PatientName[]; cloud: string; fake: boolean };
/** GET /api/state */
export type ServerState = {
  patients: PatientName[];
  active: string;
  live: Partial<Live>;
  screen_open: boolean;
  fake: boolean;
  cloud: string; // off, saved, waiting, or the text of an error
};
/** POST /api/patient-screen. other = another patient screen was used later, this one must be quiet */
export type ScreenAnswer = { command: { id: number; page: Kind | "home"; action: "start" | "stop" }; active: string; other: boolean };
/** GET /data : the newest measurement. cop = the centre of the weight in mm, right and front are + */
export type BoardData = { cells: { status: string }[]; on_board: boolean; cop: [number, number] | null; age: number; fake: boolean };
/** All numbers of GET /data, for the Live Data page. The loads are raw sensor counts, not kg */
export type LiveData = Omit<BoardData, "cells"> & {
  cells: { raw: number | null; zero: number | null; status: string }[]; // status = ok, NO SIGNAL, FULL SCALE or waiting
  load: (number | null)[]; // front left, front right, back left, back right
  total: number | null;
  left_pct: number | null; // the part of the load on the two left sensors
  front_pct: number | null;
  sway: { speed_mm_s: number; path_mm: number; area_mm2: number; trail: [number, number][] } | null; // the last 10 seconds
  cfg: { width_mm: number; length_mm: number }; // the distance between the sensors
  link: { status: string }; // the technical state of the USB cable
};
/** GET /test/status : the server records the standing test itself */
export type TestStatus = { state: Phase | "idle"; reason: string; left: number };

async function read<T>(answer: Response): Promise<T> {
  const data = await answer.json();
  if (data.error) throw new Error(data.error);
  return data as T;
}
export const get = <T,>(path: string) => fetch(path, { cache: "no-store" }).then((a) => read<T>(a));
export const post = <T,>(path: string, body: object) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((a) => read<T>(a));
