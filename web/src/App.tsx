import { useCallback, useEffect, useState } from "react";
import { getModels, type Model } from "./api";

export function App() {
  const [models, setModels] = useState<Model[] | null>(null);
  const [failed, setFailed] = useState(false);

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

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="flex items-center gap-3 font-semibold">
          <img src="/icon.svg" alt="" className="size-8" />
          Subtitle Studio
        </p>
        <h1 className="mt-10 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Subtitles for your videos, in Indian languages
        </h1>
        <p className="mt-4 max-w-xl text-lg text-slate-600 dark:text-slate-400">
          Your video is processed by your own server. Nothing is sent to other companies.
        </p>

        <h2 className="mt-12 text-lg font-semibold">Speech models</h2>
        <div className="mt-4 grid gap-4" aria-live="polite">
          {failed ? (
            <div role="alert" className="rounded-2xl border border-red-500 p-6">
              <p>The server is not answering. Check that it is running.</p>
              <button
                type="button"
                onClick={() => load()}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
              >
                Try again
              </button>
            </div>
          ) : models === null ? (
            <p>Loading…</p>
          ) : models.length === 0 ? (
            <p>No models found in the models folder.</p>
          ) : (
            models.map((model) => <ModelCard key={model.id} model={model} />)
          )}
        </div>
      </main>
    </div>
  );
}

function ModelCard({ model }: { model: Model }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-xl font-semibold">{model.name}</h3>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            model.problem
              ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
              : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          }`}
        >
          {model.problem ? "Not ready" : "Ready"}
        </span>
      </div>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        {model.problem ?? model.description}
      </p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {model.languages.map((language) => (
          <li
            key={language.code}
            lang={language.code}
            title={language.name}
            className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800"
          >
            {language.native}
          </li>
        ))}
      </ul>
    </article>
  );
}
