import { useEffect, useState } from "react";
import type { Task } from "./App";
import { createJob, deleteJob, followJob } from "./api";
import type { Line } from "./lines";

export type Job = {
  step: "uploading" | "waiting" | "working" | "done" | "failed";
  percent: number;
  subtitles: Line[];
  error: string;
};

const START: Job = { step: "uploading", percent: 0, subtitles: [], error: "" };

/**
 * Sends the task to the server and follows it. Leaving the screen cancels it.
 * The function it returns changes the subtitles; ones that arrive later are still added at the end.
 */
export function useJob(
  task: Task,
  attempt: number,
): [Job, (edit: (lines: Line[]) => Line[]) => void] {
  const [job, setJob] = useState(START);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt runs the same task again
  useEffect(() => {
    const upload = new AbortController();
    let leave = () => upload.abort();
    const change = (part: Partial<Job>) => setJob((old) => ({ ...old, ...part }));
    const fail = (error: string) => change({ step: "failed", error });
    setJob(START);

    const { file, model, language } = task;
    createJob(file, model.id, language.code, (percent) => change({ percent }), upload.signal).then(
      (id) => {
        const stop = followJob(id, (event) => {
          if (event.type === "waiting") change({ step: "waiting", percent: 0 });
          else if (event.type === "progress") change({ step: "working", percent: event.percent });
          else if (event.type === "done") change({ step: "done", percent: 100 });
          else if (event.type === "error") fail(event.message);
          else {
            const { start, end, text } = event;
            setJob((old) => {
              const line = { id: old.subtitles.length, start, end, text };
              return { ...old, subtitles: [...old.subtitles, line] };
            });
          }
        });
        leave = () => {
          stop();
          deleteJob(id);
        };
        if (upload.signal.aborted) leave();
      },
      (error: Error) => fail(error.message),
    );
    return () => leave();
  }, [task, attempt]);

  const edit = (change: (lines: Line[]) => Line[]) =>
    setJob((old) => ({ ...old, subtitles: change(old.subtitles) }));
  return [job, edit];
}
