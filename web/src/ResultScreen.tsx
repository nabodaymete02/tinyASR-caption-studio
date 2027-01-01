import { useEffect, useRef, useState } from "react";
import type { Task } from "./App";
import type { Subtitle } from "./api";
import { saveFile, shortTime, toSrt, toText, twoLines } from "./srt";
import { card, primaryButton, quietButton, quietText } from "./ui";
import { type Job, useJob } from "./useJob";

const STEPS: Record<Job["step"], string> = {
  uploading: "Sending the video",
  waiting: "Waiting for other videos to finish",
  working: "Listening and writing subtitles",
  done: "Your subtitles are ready",
  failed: "The subtitles could not be finished",
};

export function ResultScreen({ task, onLeave }: { task: Task; onLeave: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const { step, percent, subtitles, error } = useJob(task, attempt);
  const [copied, setCopied] = useState(false);
  const [time, setTime] = useState(0);
  const player = useRef<HTMLVideoElement>(null);

  const current = subtitles.findIndex((s) => time >= s.start && time < s.end);
  const active = step === "uploading" || step === "waiting" || step === "working";
  const ready = step === "done" && subtitles.length > 0;

  const copy = async () => {
    await navigator.clipboard.writeText(toText(subtitles));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const jump = (subtitle: Subtitle) => {
    setTime(subtitle.start);
    if (player.current) player.current.currentTime = subtitle.start;
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-2xl font-bold break-words">{task.file.name}</h1>
          <p className={quietText}>
            {task.language.name}, {task.model.name}
          </p>
        </div>
        <button type="button" className={quietButton} onClick={onLeave}>
          {active ? "Cancel" : "New video"}
        </button>
        <button type="button" className={quietButton} disabled={!ready} onClick={copy}>
          {copied ? "Copied" : "Copy text"}
        </button>
        <button
          type="button"
          className={primaryButton}
          disabled={!ready}
          onClick={() =>
            saveFile(`${task.file.name.replace(/\.[^.]+$/, "")}.srt`, toSrt(subtitles))
          }
        >
          Save SRT
        </button>
      </div>

      <div className={`mt-6 p-4 ${card}`}>
        <p role="status" className="font-medium">
          {step === "done" && subtitles.length === 0 ? "No speech was found" : STEPS[step]}
        </p>
        {step === "failed" && (
          <div role="alert">
            <p className="mt-1">{error}</p>
            <button
              type="button"
              className={`mt-3 ${primaryButton}`}
              onClick={() => setAttempt(attempt + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {ready && (
          <p className={`mt-1 ${quietText}`}>
            Some words may be wrong. Check names and numbers before you publish.
          </p>
        )}
        {step === "done" && subtitles.length === 0 && (
          <p className={`mt-1 ${quietText}`}>Check that you chose the right language.</p>
        )}
        {active && (
          <progress
            className="mt-3 block h-2 w-full overflow-hidden rounded-full accent-indigo-600"
            aria-label={STEPS[step]}
            max={100}
            value={step === "waiting" ? undefined : percent}
          />
        )}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Player
          file={task.file}
          player={player}
          onTime={setTime}
          subtitle={subtitles[current]?.text}
          language={task.language.code}
        />
        <SubtitleList
          subtitles={subtitles}
          current={current}
          language={task.language.code}
          onPick={jump}
        />
      </div>
    </main>
  );
}

function Player(props: {
  file: File;
  player: React.RefObject<HTMLVideoElement | null>;
  onTime: (seconds: number) => void;
  subtitle?: string;
  language: string;
}) {
  const { file, player, onTime, subtitle, language } = props;
  const [broken, setBroken] = useState(false);

  // The video plays straight from the user's computer.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (player.current) player.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, player]);

  return (
    <div className="lg:sticky lg:top-6">
      <div className="relative overflow-hidden rounded-2xl bg-black">
        {/* biome-ignore lint/a11y/useMediaCaption: the subtitles are drawn over the video below */}
        <video
          ref={player}
          controls
          playsInline
          className="aspect-video w-full"
          onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)}
          onSeeked={(e) => onTime(e.currentTarget.currentTime)}
          onError={() => setBroken(true)}
        />
        {subtitle && (
          <p
            lang={language}
            dir="auto"
            className="pointer-events-none absolute inset-x-4 bottom-16 text-center text-lg leading-snug whitespace-pre-line text-white sm:text-2xl"
          >
            <span className="rounded bg-black/75 box-decoration-clone px-2 py-1">
              {twoLines(subtitle)}
            </span>
          </p>
        )}
      </div>
      {broken && (
        <p className={`mt-3 ${quietText}`}>
          This browser cannot play this kind of file. The subtitles are not affected.
        </p>
      )}
    </div>
  );
}

function SubtitleList(props: {
  subtitles: Subtitle[];
  current: number;
  language: string;
  onPick: (subtitle: Subtitle) => void;
}) {
  const { subtitles, current, language, onPick } = props;
  const list = useRef<HTMLOListElement>(null);

  // Keeps the subtitle being spoken in view, without moving the rest of the page.
  useEffect(() => {
    const item = list.current?.children[current];
    if (!(item instanceof HTMLElement) || !list.current) return;
    const top = item.offsetTop - list.current.offsetTop;
    list.current.scrollTo?.({ top: top - list.current.clientHeight / 3, behavior: "smooth" });
  }, [current]);

  if (subtitles.length === 0) {
    return <p className={`p-6 ${card} ${quietText}`}>Subtitles will appear here one by one.</p>;
  }
  return (
    <ol ref={list} className={`max-h-[70dvh] overflow-y-auto p-2 ${card}`}>
      {subtitles.map((subtitle, i) => (
        <li key={subtitle.start}>
          <button
            type="button"
            onClick={() => onPick(subtitle)}
            aria-current={i === current || undefined}
            className="flex w-full cursor-pointer gap-4 rounded-xl p-3 text-left transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 aria-current:bg-indigo-50 dark:hover:bg-slate-800 dark:aria-current:bg-indigo-950"
          >
            <span className={`w-14 shrink-0 text-sm leading-7 tabular-nums ${quietText}`}>
              {shortTime(subtitle.start)}
            </span>
            <span lang={language} dir="auto" className="grow leading-7">
              {subtitle.text}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
