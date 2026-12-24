import { BoardHelp } from "../shared/board-line";
import { ExerciseList } from "../shared/exercise-list";
import { Facts } from "./facts";
import type { Board } from "@/hooks/use-board";
import type { Kind, Summary } from "@/lib/api";
import { boardText } from "@/lib/board-words";
import type { View } from "@/lib/session";

type Props = { summary: Summary; say: string; board: Board; done: Kind[]; saving: View["saving"]; onPick: (kind: Kind) => void };

/** Step 2: the three exercises of the chosen patient */
export function Choose({ summary, say, board, done, saving, onPick }: Props) {
  const { name } = summary.patient, size = name.length > 18 ? "text-3xl md:text-4xl" : "text-[clamp(2.5rem,4.4vw,5rem)]";
  return (
    <div className="my-auto max-lg:pt-3">
      <h1 className={"line-clamp-2 leading-tight font-semibold tracking-tight break-words " + size}><bdi>{name}</bdi></h1>
      <p role="status" className="text-2xl">{say}</p>
      <Trouble board={board} />
      <Saving saving={saving} what="The last result" />
      <h2 className="mt-5 mb-3 text-2xl font-semibold">Choose an exercise</h2>
      <ExerciseList onPick={onPick} done={done} className="bg-bubble hover:bg-white" />
      <div className="mt-5 text-xl leading-snug"><Facts summary={summary} /></div>
    </div>
  );
}

/** The board does not work. The patient calls somebody, and this text is for the person who comes to help. */
export function Trouble({ board }: { board: Board }) {
  const now = boardText(board);
  if (!now.problem) return null;
  return <div className="flex flex-wrap items-center gap-x-5 text-xl"><p className="font-semibold text-alert">{now.text}.</p><BoardHelp board={board} /></div>;
}

/** Only when a result is not saved */
export function Saving({ saving, what }: { saving: View["saving"]; what: string }) {
  if (saving !== "trying" && saving !== "failed") return null;
  const text = saving === "trying" ? "is not saved yet. Trying again. Keep this page open." : "was not saved. Please tell your therapist.";
  return <p role="alert" className="mt-2 text-xl font-semibold text-alert">{what} {text}</p>;
}
