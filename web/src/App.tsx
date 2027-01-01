import { useState } from "react";
import type { Language, Model } from "./api";
import { ResultScreen } from "./ResultScreen";
import { StartScreen } from "./StartScreen";

export type Task = { file: File; model: Model; language: Language };

export function App() {
  const [task, setTask] = useState<Task | null>(null);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-6 pt-6 font-semibold">
        <img src="/icon.svg" alt="" className="size-8" />
        Subtitle Studio
      </header>
      {task ? (
        <ResultScreen task={task} onLeave={() => setTask(null)} />
      ) : (
        <StartScreen onStart={setTask} />
      )}
    </div>
  );
}
