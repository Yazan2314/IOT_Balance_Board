"use client";
import { useRef, useState } from "react";
import { get, type BoardData } from "@/lib/api";
import { PREVIEW, type Preview } from "@/lib/preview";
import { usePoll } from "./use-poll";

/** What the bubble shows. side and front: -1 .. 1, moving: 0 (calm) .. 1 (moves a lot) */
export type Motion = { side: number; front: number; moving: number };
export type BoardState = "loading" | "offline" | "no-data" | "sensor" | "empty" | "on";
export type Board = { state: BoardState; badCell: string; lean: "" | "left" | "right"; much: boolean; restless: boolean; fake: boolean };

const HALF_FEET_MM = 85; // half of the distance between the feet
const CELLS = ["front left", "front right", "back left", "back right"];
// Our own limits: 0.1 = 45 % / 55 % on the legs, 0.6 = about 36 mm/s
const LEAN = 0.1, MUCH = 0.6, RESTLESS = 0.6;
const START: Board = { state: "loading", badCell: "", lean: "", much: false, restless: false, fake: false };

/** Reads the live board 5 times per second. Only for the picture and the words: nothing from here is saved. */
export function useBoard(preview: Preview) {
  const motion = useRef<Motion>({ side: 0, front: 0, moving: 0 }); // changes all the time, so it is not React state
  const [board, setBoard] = useState<Board>(START);
  const filter = useRef({ x: 0, y: 0, middle: 0, on: false, time: 0 });

  const show = (next: Board) => setBoard((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));

  usePoll(async () => {
    const m = motion.current, f = filter.current, now = performance.now(), dt = Math.min(1, (now - f.time) / 1000);
    f.time = now;
    let data: BoardData;
    try { data = await get<BoardData>("/data"); }
    catch { Object.assign(m, { side: 0, front: 0, moving: 0 }); return show({ ...START, state: "offline" }); }

    if (preview !== "live") {
      Object.assign(m, PREVIEW[preview].motion(now / 1000));
      return show({ ...START, state: "on", ...words(m), ...PREVIEW[preview].board, fake: data.fake });
    }
    const bad = data.cells.findIndex((c) => c.status !== "ok");
    const state: BoardState = data.age > 2 ? "no-data" : bad >= 0 ? "sensor" : data.on_board && data.cop ? "on" : "empty";
    if (state !== "on" || !data.cop) {
      f.on = false;
      Object.assign(m, { side: 0, front: 0, moving: 0 });
      return show({ ...START, state, badCell: CELLS[bad] ?? "", fake: data.fake });
    }
    const [x, y] = data.cop;
    if (!f.on) Object.assign(f, { x, y, middle: y, on: true });
    const k = Math.min(1, dt * 2), dx = (x - f.x) * k, dy = (y - f.y) * k; // light filter against noise
    f.x += dx; f.y += dy;
    f.middle += (f.y - f.middle) * dt * 0.05; // people do not stand exactly in the middle front to back, so we show only the change
    m.side = clamp(f.x / HALF_FEET_MM);
    m.front = clamp((f.y - f.middle) / HALF_FEET_MM);
    m.moving += (Math.min(1, Math.hypot(dx, dy) / Math.max(dt, 0.05) / 60) - m.moving) * dt;
    show({ ...START, state, ...words(m), fake: data.fake });
  }, 200);

  return { board, motion };
}
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const words = (m: Motion): Pick<Board, "lean" | "much" | "restless"> => ({
  lean: Math.abs(m.side) < LEAN ? "" : m.side < 0 ? "left" : "right", much: Math.abs(m.side) >= MUCH, restless: m.moving > RESTLESS });
