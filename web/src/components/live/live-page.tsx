"use client";
import { useState } from "react";
import { BoardTop } from "./board-top";
import { LoadChart, SECONDS, type Loads } from "./load-chart";
import { BoardLine, BoardSteps } from "../shared/board-line";
import { Fold } from "../shared/fold";
import { Page } from "../shared/page";
import { SetZero } from "../shared/set-zero";
import { FIELD, Told } from "../shared/told";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useBoard } from "@/hooks/use-board";
import { get, type LiveData } from "@/lib/api";
import { boardText, CELLS, counts } from "@/lib/board-words";
import { LIVE, MENU, THERAPIST } from "@/lib/places";

const FEET_MM = 170; // the distance between the feet
const NONE = "–"; // no number now

/** What the board measures now, 5 times per second. First the simple numbers, then the raw numbers of the sensors for the team. */
export function LivePage() {
  const [last, setLast] = useState<LiveData | null>(null), [loads, setLoads] = useState<Loads>([]);
  const { board, motion } = useBoard((d) => {
    const now = Date.now(), total = d.total;
    setLast(d);
    if (total != null && d.age < 2) setLoads((old) => [...old.filter(([time]) => now - time < SECONDS * 1000), [now, total]]);
  });
  const d = board.state === "sensor" || board.state === "empty" || board.state === "on" ? last : null; // never show old numbers
  // The sensors are 640 mm apart but the feet only 170 mm.
  // So the part of the load on the left sensors must be made larger to get the weight on the left leg.
  const left = d?.left_pct == null ? null : Math.max(0, Math.min(100, 50 + ((d.left_pct - 50) * d.cfg.width_mm) / FEET_MM));
  const s = d?.on_board ? d.sway : null, cop = d?.cop;
  const side = (mm: number, plus: string, minus: string) => `${Math.abs(mm).toFixed(0)} mm ${mm < 0 ? minus : plus}`;

  return (
    <Page way={[MENU, THERAPIST]} title={LIVE.name} actions={<SetZero board={board} />} line={<BoardLine board={board} motion={motion} help={false} />}>
      <div className="page-x grid grid-cols-[minmax(0,1fr)] gap-12">
        {boardText(board).problem && (
          <section aria-label="What to do" className="max-w-4xl rounded-3xl bg-level p-6 md:p-8">
            <h2 className="mb-4 text-2xl font-semibold">What to do</h2><BoardSteps board={board} />
          </section>
        )}
        {d && (
          <>
            <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[1.25fr_1fr]">
              <BoardTop data={d} />
              <div className="grid gap-7">
                <Split names={["Left leg", "Right leg"]} part={left} />
                <Split names={["Front", "Back"]} part={d.front_pct} />
                <dl className="text-lg">
                  <Row name="Total load">{d.total == null ? NONE : `${counts(d.total)} sensor counts (not kg)`}</Row>
                  <Row name="Centre of pressure">{cop ? `${side(cop[0], "right", "left")}, ${side(cop[1], "front", "back")}` : NONE}</Row>
                  <Row name="Sway speed, last 10 seconds">{s ? `${s.speed_mm_s.toFixed(1)} mm/s` : NONE}</Row>
                  <Row name="Sway path, last 10 seconds">{s ? `${s.path_mm.toFixed(0)} mm` : NONE}</Row>
                  <Row name="Sway area, last 10 seconds">{s ? `${s.area_mm2.toFixed(0)} mm²` : NONE}</Row>
                </dl>
              </div>
            </div>
            <LoadChart loads={loads} />
          </>
        )}
        {last && <Sensors data={last} live={!!d} />}
        {last && <BoardSize cfg={last.cfg} />}
      </div>
    </Page>
  );
}

/** One whole in two parts, with both numbers. null = no number now */
function Split({ names, part }: { names: [string, string]; part: number | null }) {
  const first = part == null ? 50 : Math.round(part), number = "block text-4xl leading-none font-semibold tracking-tight";
  return (
    <div>
      <div className="mb-2 flex justify-between text-lg">
        <p>{names[0]}<b className={number}>{part == null ? NONE : `${first}%`}</b></p>
        <p className="text-right">{names[1]}<b className={number}>{part == null ? NONE : `${100 - first}%`}</b></p>
      </div>
      <div className={`flex h-6 gap-0.5 overflow-hidden rounded-full ${part == null ? "opacity-30" : ""}`} aria-hidden="true">
        <i className="bg-pine transition-[width] duration-200" style={{ width: first + "%" }} /><i className="flex-1 bg-level-deep" />
      </div>
    </div>
  );
}
const Row = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap justify-between gap-x-6 border-t border-line py-2">
    <dt className="text-soft">{name}</dt><dd className="font-semibold tabular-nums">{children}</dd>
  </div>
);

/** For the team: the raw numbers of the four sensors */
function Sensors({ data, live }: { data: LiveData; live: boolean }) {
  const names = ["Sensor", "Cell", "DT wire"], numbers = ["Raw number", "Zero", "Load"];
  const head = "py-2 pr-8 text-left font-normal", cell = "border-t border-line py-2 pr-8";
  return (
    <section>
      <h2 className="mb-1 text-2xl font-semibold">Sensors</h2>
      <p className="mb-4 max-w-[80ch] text-lg text-soft">
        Load = raw number minus zero, in counts of the HX711. It is not kg, because the sensors are not calibrated.
        The zero follows slow changes by itself while the board is empty.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full max-w-4xl text-lg whitespace-nowrap tabular-nums">
          <thead>
            <tr className="text-soft">
              {names.map((name) => <th key={name} className={head}>{name}</th>)}
              {numbers.map((name) => <th key={name} className="py-2 pr-8 text-right font-normal">{name}</th>)}
              <th className={head}>State</th>
            </tr>
          </thead>
          <tbody>
            {CELLS.map((c, i) => {
              const { raw, zero, status } = data.cells[i], bad = live && status !== "ok";
              return (
                <tr key={c.name}>
                  <td className={cell}>{c.name}</td><td className={cell}>{c.cell}</td><td className={cell}>{c.pin}</td>
                  {[raw, zero, data.load[i]].map((v, n) => <td key={n} className={cell + " text-right"}>{live && v != null ? Math.round(v).toLocaleString("en") : NONE}</td>)}
                  <td className={`${cell} ${bad ? "font-semibold text-alert" : ""}`}>{live ? status : NONE}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Only after somebody moved the sensors: the distance between them. The centre of pressure is calculated from it. */
function BoardSize({ cfg }: { cfg: LiveData["cfg"] }) {
  const [w, setW] = useState(String(cfg.width_mm)), [l, setL] = useState(String(cfg.length_mm));
  const { run, told } = useAction();
  const save = (e: React.FormEvent) => { e.preventDefault(); run(() => get(`/size?${new URLSearchParams({ w, l })}`), "Saved"); };
  const field = (name: string, value: string, set: (v: string) => void) => (
    <label>{name}<input type="number" min={50} max={2000} required value={value} onChange={(e) => set(e.target.value)} className={"mt-1 " + FIELD} /></label>
  );
  return (
    <Fold name="Board size">
      <form onSubmit={save} className="flex flex-wrap items-end gap-4 py-2">
        {field("Left to right, in mm", w, setW)}{field("Front to back, in mm", l, setL)}
        <Button type="submit" disabled={+w === cfg.width_mm && +l === cfg.length_mm}>Save size</Button><Told told={told} />
      </form>
      <p className="mt-2 max-w-[60ch] text-soft">The distance between the middles of the sensors. Change it only when a sensor was moved.</p>
    </Fold>
  );
}
