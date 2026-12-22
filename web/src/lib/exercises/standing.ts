import type { Phase, TestStatus } from "../api";
import type { Exercise } from "./exercise";

/** The 30-second standing test. The server measures and saves it, we only show its state. */
export class StandingTest implements Exercise {
  kind = "test" as const;
  source = "/test/status" as const;
  phase: Phase = "ready";
  left = 3;
  score = 0;

  start() {}
  data(d: TestStatus | null) {
    if (!d) return;
    this.phase = d.state === "idle" ? "stopped" : d.state; // the server stops the test when the patient steps off
    this.left = d.left;
  }
  metrics() { return null; }
}
