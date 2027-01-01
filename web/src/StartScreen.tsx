import { type DragEvent, useCallback, useEffect, useState } from "react";
import type { Task } from "./App";
import { getModels, type Model } from "./api";
import { card, primaryButton, quietText } from "./ui";

const REMEMBER = "language";

export function StartScreen({ onStart }: { onStart: (task: Task) => void }) {
  const [models, setModels] = useState<Model[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [modelId, setModelId] = useState("");
  const [code, setCode] = useState(() => localStorage.getItem(REMEMBER) ?? "");
  const [dragging, setDragging] = useState(false);

  const load = useCallback((signal?: AbortSignal) => {
    setFailed(false);
    getModels(signal).then(setModels, () => {
      if (!signal?.aborted) setFailed(true);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const model = models?.find((m) => m.id === modelId) ?? models?.find((m) => !m.problem);
  const language = model?.languages.find((l) => l.code === code);

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    setFile(e.dataTransfer.files[0] ?? file);
  };

  const start = () => {
    if (!file || !model || !language) return;
    localStorage.setItem(REMEMBER, language.code);
    onStart({ file, model, language });
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
        Subtitles for your videos, in Indian languages
      </h1>
      <p className={`mt-4 text-lg ${quietText}`}>
        Add a video, choose its language and get an SRT file for YouTube or your video editor.
      </p>

      {failed && (
        <div role="alert" className="mt-8 rounded-2xl border border-red-500 p-6">
          <p>The server is not answering. Check that it is running.</p>
          <button type="button" onClick={() => load()} className={`mt-4 ${primaryButton}`}>
            Try again
          </button>
        </div>
      )}

      <form
        className="mt-10 grid gap-8"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={`grid cursor-pointer place-items-center gap-1 rounded-3xl border-2 border-dashed px-6 py-14 text-center transition focus-within:border-indigo-500 ${
            dragging || file
              ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
              : "border-slate-300 bg-white hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
          }`}
        >
          <input
            type="file"
            accept="video/*,audio/*,.mkv"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? file)}
          />
          <span className="max-w-full text-xl font-semibold break-words">
            {file ? file.name : "Drop a video or audio file here"}
          </span>
          <span className={quietText}>
            {file ? `${size(file.size)}. Click to choose another.` : "or click to choose one"}
          </span>
        </label>

        {models?.length === 0 && <p role="alert">No models were found in the models folder.</p>}

        {models && models.length > 0 && (
          <fieldset>
            <legend className="text-lg font-semibold">Speech model</legend>
            <div className="mt-3 grid gap-3">
              {models.map((m) => (
                <label
                  key={m.id}
                  className={`flex items-start gap-3 p-4 has-checked:border-indigo-500 ${card}`}
                >
                  <input
                    type="radio"
                    name="model"
                    className="mt-1.5 accent-indigo-600"
                    checked={m === model}
                    disabled={m.problem !== null}
                    onChange={() => setModelId(m.id)}
                  />
                  <span>
                    <span className="font-semibold">{m.name}</span>
                    <span className={`block ${quietText}`}>{m.problem ?? m.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {model && (
          <fieldset>
            <legend className="text-lg font-semibold">Language spoken in the video</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {model.languages.map((l) => (
                <label
                  key={l.code}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 transition hover:border-indigo-400 has-checked:border-indigo-600 has-checked:bg-indigo-600 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-500 dark:border-slate-800 dark:bg-slate-900"
                >
                  <input
                    type="radio"
                    name="language"
                    className="sr-only"
                    checked={l.code === code}
                    onChange={() => setCode(l.code)}
                  />
                  <span lang={l.code}>{l.native}</span>
                  {l.native !== l.name && <span className="ml-2 text-sm opacity-75">{l.name}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <button
            type="submit"
            disabled={!file || !language}
            className={`w-full py-3.5 text-lg ${primaryButton}`}
          >
            Create subtitles
          </button>
          <p className={`mt-3 text-center text-sm ${quietText}`}>
            Your video goes only to this app's server, and is deleted when the subtitles are ready.
          </p>
        </div>
      </form>
    </main>
  );
}

function size(bytes: number): string {
  return bytes < 1e9
    ? `${Math.max(0.1, bytes / 1e6).toFixed(1)} MB`
    : `${(bytes / 1e9).toFixed(1)} GB`;
}
