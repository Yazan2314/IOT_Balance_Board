// One exercise from "step on the board" to "saved", with a simulated server and a simulated clock. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Board } from "../src/hooks/use-board.ts";
import type { Patient } from "../src/lib/api.ts";
import { headline, hint } from "../src/lib/patient-words.ts";
import { HOME, Session, type View } from "../src/lib/session.ts";

const ANNA = { id: "anna", name: "Anna", goal: null, difficulty: { game: { size: 0.13, wait: 10, time: 30, hold: 1.5 }, voice: { zone: 20, time: 30 } } } as Patient;
let now = 0, asked: string[] = [], saved: { patient: string; kind: string }[] = [], broken = false, state = "running";
performance.now = () => now;
globalThis.fetch = (async (path: string, init?: { body?: string }) => {
  asked.push(path);
  if (path === "/api/session/add") {
    if (broken) throw new TypeError("no connection");
    saved.push(JSON.parse(init!.body!));
  }
  const answer = path === "/data" ? { cells: [{ status: "ok" }], on_board: true, cop: [0, 0], age: 0 } : path === "/test/status" ? { state, reason: "", left: 20 } : {};
  return { json: async () => ({ error: "", ...answer }) };
}) as unknown as typeof fetch;

function start() {
  asked = []; saved = []; broken = false; state = "running";
  const views: View[] = [], session = new Session((v) => views.push(v), () => {});
  /** Stand on the board (or not) for some seconds */
  const stand = async (seconds: number, on = true) => { for (const end = now + seconds * 1000; now < end; now += 80) await session.step(on); };
  return { session, views, stand };
}

test("an exercise starts by itself on the board, and is saved for the patient who did it", async () => {
  const { session, stand } = start();
  await session.open("voice", ANNA);
  await stand(5, false); assert.equal(session.view.stage, "waiting"); // nobody on the board: it does not start
  await stand(2); assert.equal(session.view.stage, "exercise");
  assert.equal(session.view.patient, "anna");
  await stand(40); assert.equal(session.view.stage, "result");
  assert.deepEqual(saved.map((s) => [s.patient, s.kind]), [["anna", "voice"]]); // one time, not two
  assert.equal(session.view.saving, "saved");
});
test("Stop saves nothing and says so. Go Back opens the list", async () => {
  const { session, stand } = start();
  await session.open("voice", ANNA); await stand(10);
  await session.stop(); assert.equal(session.view.stage, "stopped");
  assert.equal(hint(session.view, true), "Nothing was saved.");
  await stand(60); assert.equal(session.view.stage, "stopped"); // it does not start again by itself
  await session.close(); assert.equal(session.view.stage, "home");
  assert.equal(saved.length, 0);
});
test("the standing test runs on the server, so Go Back must stop it there", async () => {
  const { session, stand } = start();
  await session.open("test", ANNA); await stand(5);
  const commands = () => asked.filter((path) => path === "/test/start" || path === "/test/stop");
  assert.deepEqual(commands(), ["/test/stop", "/test/start"]); // first end an old test that a closed page left behind
  await session.close(); assert.equal(commands().at(-1), "/test/stop");
});
test("a step off in the standing test starts it again", async () => {
  const { session, stand } = start();
  await session.open("test", ANNA); await stand(5); assert.equal(session.view.stage, "exercise");
  state = "stopped"; await stand(0.1); assert.equal(session.view.stage, "waiting");
  assert.equal(hint(session.view, false), "You stepped off, so the test starts again.");
});
test("no connection: the result is not lost, also after Go Back", async () => {
  const { session, stand } = start();
  await session.open("voice", ANNA); await stand(5); broken = true; await stand(40);
  assert.equal(session.view.saving, "trying");
  await session.close(); assert.deepEqual([session.view.stage, session.view.saving], ["home", "trying"]); // the list still says it
  broken = false; await new Promise((ok) => setTimeout(ok, 2100));
  assert.deepEqual([session.view.saving, saved.length], ["saved", 1]);
});
test("the list of exercises never says: step on the board. First choose, then step on", () => {
  const board = { state: "empty", cell: -1, cause: "", lean: "", much: false, restless: false } as Board, someone = {} as never;
  assert.equal(headline(board, HOME, someone), "The board is ready");
  assert.equal(headline(board, { ...HOME, stage: "waiting" }, someone), "Step on the board");
  assert.equal(headline({ ...board, state: "no-data" }, HOME, someone), "Please call your therapist");
});
