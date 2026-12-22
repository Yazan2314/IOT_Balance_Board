// Only for looking at the design with `python server.py --fake`: show one state of the board on purpose.
import type { Board, Motion } from "@/hooks/use-board";

type Shown = { label: string; motion: (t: number) => Motion; board?: Partial<Board> };
const still: Motion = { side: 0, front: 0, moving: 0 };

export type Preview = "live" | PreviewId;
type PreviewId = "steady" | "left" | "drifts" | "off" | "sensor" | "offline" | "loading";
export const PREVIEW: Record<PreviewId, Shown> = {
  steady: { label: "Steady", motion: (t) => ({ side: 0.03 * Math.sin(t * 0.7), front: 0.03 * Math.cos(t * 0.5), moving: 0.08 }) },
  left: { label: "Leans left", motion: (t) => ({ side: -0.36 + 0.04 * Math.sin(t), front: 0.03 * Math.cos(t), moving: 0.15 }) },
  drifts: { label: "Moves a lot", motion: (t) => ({ side: 0.45 * Math.sin(t * 1.9), front: 0.3 * Math.cos(t * 1.3), moving: 0.95 }) },
  off: { label: "Stepped off", motion: () => still, board: { state: "empty" } },
  sensor: { label: "Sensor error", motion: () => still, board: { state: "sensor", badCell: "back right" } },
  offline: { label: "No connection", motion: () => still, board: { state: "offline" } },
  loading: { label: "Loading", motion: () => still, board: { state: "loading" } },
};
