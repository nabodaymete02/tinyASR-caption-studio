import { useEffect, useRef, useState } from "react";
import type { Task } from "./App";
import { Keyboard } from "./Keyboard";
import type { Line } from "./lines";
import { SubtitleList } from "./SubtitleList";
import { saveFile, toSrt, toText, twoLines } from "./srt";
import { card, primaryButton, quietButton, quietText } from "./ui";
import { type Job, useJob } from "./useJob";

const STEPS: Record<Job["step"], string> = {
  uploading: "Sending the video",
  waiting: "Waiting to start",
  working: "Listening and writing subtitles",
  done: "Your subtitles are ready",
  failed: "The subtitles could not be finished",
};

export function ResultScreen({ task, onLeave }: { task: Task; onLeave: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [{ step, percent, subtitles, error }, edit] = useJob(task, attempt);
  const [saved, setSaved] = useState(true);
  const [editing, setEditing] = useState(false);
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

  const change = (how: (lines: Line[]) => Line[]) => {
    edit(how);
    setSaved(false);
  };

  const jump = (seconds: number, play = false) => {
    setTime(seconds);
    if (!player.current) return;
    player.current.currentTime = seconds;
    if (play) player.current.play().catch(() => {});
  };

  const save = () => {
    saveFile(`${task.file.name.replace(/\.[^.]+$/, "")}.srt`, toSrt(subtitles));
    setSaved(true);
  };

  const leave = () => {
    if (saved || window.confirm("Your changes are not saved as an SRT file. Leave anyway?")) {
      onLeave();
    }
  };

  const tryAgain = () => {
    setSaved(true);
    setEditing(false);
    setAttempt(attempt + 1);
  };

  // The browser asks before a refresh or a closed tab throws changes away.
  useEffect(() => {
    if (saved) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [saved]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-2xl font-bold break-words">{task.file.name}</h1>
          <p className={quietText}>
            {task.language.name}, {task.model.name}
          </p>
        </div>
        <button type="button" className={quietButton} onClick={leave}>
          {active ? "Cancel" : "New video"}
        </button>
        <button type="button" className={quietButton} disabled={!ready} onClick={copy}>
          {copied ? "Copied" : "Copy text"}
        </button>
        <button type="button" className={primaryButton} disabled={!ready} onClick={save}>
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
            <button type="button" className={`mt-3 ${primaryButton}`} onClick={tryAgain}>
              Try again
            </button>
          </div>
        )}
        {ready && (
          <p className={`mt-1 ${quietText}`}>
            Some words may be wrong. Press a pencil to correct them or change their timing.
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
        <div className="grid gap-4 lg:sticky lg:top-6">
          <Player
            file={task.file}
            player={player}
            onTime={setTime}
            subtitle={subtitles[current]?.text}
            language={task.language.code}
            small={editing}
          />
          {editing && <Keyboard language={task.language} />}
        </div>
        {(active || subtitles.length > 0) && (
          <SubtitleList
            subtitles={subtitles}
            current={current}
            language={task.language.code}
            editing={editing}
            onEditing={setEditing}
            onPick={jump}
            onChange={change}
            video={player}
            canRetime={!active}
          />
        )}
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
  /** Leaves room for the keyboard. */
  small: boolean;
}) {
  const { file, player, onTime, subtitle, language, small } = props;
  const [broken, setBroken] = useState(false);

  // The video plays straight from the user's computer.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (player.current) player.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, player]);

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-black">
        {/* biome-ignore lint/a11y/useMediaCaption: the subtitles are drawn over the video below */}
        <video
          ref={player}
          controls
          playsInline
          className={small ? "h-[36dvh] w-full" : "aspect-video w-full"}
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
