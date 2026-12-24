import { ExerciseList } from "../shared/exercise-list";
import { Window, WindowButtons } from "../shared/window";
import { Button } from "@/components/ui/button";
import type { Board } from "@/hooks/use-board";
import type { Kind, Summary } from "@/lib/api";
import { boardText } from "@/lib/board-words";
import { doneToday, levelText } from "@/lib/levels";

const OPEN = "It starts on the patient screen, when the patient stands on the board.";
const CLOSED = "The patient screen opens in a new window. The exercise starts when the patient stands on the board.";

type Props = { open: boolean; onOpen: (open: boolean) => void; summary: Summary; board: Board; screen: boolean; onStart: (kind?: Kind) => void };

/** The therapist chooses an exercise for this patient. screen = a patient screen is already open */
export function StartWindow({ open, onOpen, summary, board, screen, onStart }: Props) {
  const now = boardText(board);
  return (
    <Window open={open} onOpen={onOpen} title="Start an exercise" text={screen ? OPEN : CLOSED}>
      {now.problem && <p className="mb-4 font-semibold text-alert">{now.text}. The exercise can start only when the board works.</p>}
      <ExerciseList className="bg-quiet hover:bg-level" done={doneToday(summary)} onPick={onStart}
        more={(kind) => (kind === "test" ? "30 seconds, always the same" : levelText(kind, summary.patient.difficulty[kind]))} />
      <WindowButtons>{!screen && <Button onClick={() => onStart()}>Only open the patient screen</Button>}</WindowButtons>
    </Window>
  );
}
