import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from "react";
import { LineTools } from "./LineTools";
import type { Line } from "./lines";
import { shortTime } from "./srt";
import { card, quietText } from "./ui";

export function SubtitleList(props: {
  subtitles: Line[];
  current: number;
  language: string;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onPick: (seconds: number, play?: boolean) => void;
  onChange: (how: (lines: Line[]) => Line[]) => void;
  video: RefObject<HTMLVideoElement | null>;
  /** Times can be changed once every subtitle has arrived. */
  canRetime: boolean;
}) {
  const { subtitles, current, language, editing, onEditing, onPick, onChange, video } = props;
  const list = useRef<HTMLOListElement>(null);
  const [chosen, setChosen] = useState(0);

  // Keeps the subtitle being spoken in view, without moving the rest of the page or the line being edited.
  useEffect(() => {
    const item = list.current?.children[current];
    if (editing || !(item instanceof HTMLElement) || !list.current) return;
    const top = item.offsetTop - list.current.offsetTop;
    list.current.scrollTo?.({ top: top - list.current.clientHeight / 3, behavior: "smooth" });
  }, [current, editing]);

  // Editing starts on the line whose pencil was pressed.
  const start = useRef(0);
  useEffect(() => {
    if (editing) focusLine(list.current, start.current);
  }, [editing]);

  const moveOnEnter = (e: KeyboardEvent, i: number) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    focusLine(list.current, i + (e.shiftKey ? -1 : 1));
  };

  if (subtitles.length === 0) {
    return <p className={`p-6 ${card} ${quietText}`}>Subtitles will appear here one by one.</p>;
  }
  return (
    <section className={card} aria-label="Subtitles">
      <div className="flex items-center min-h-13 justify-between gap-4 border-b border-slate-200 py-2 pr-2 pl-5 dark:border-slate-800">
        <h2 className="font-semibold">Subtitles</h2>
        {editing && (
          <button
            type="button"
            onClick={() => onEditing(false)}
            className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-1.5 font-medium text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Done
          </button>
        )}
      </div>
      {editing && (
        <p className={`px-5 pt-3 text-sm ${quietText}`}>
          Press a time to hear that line. Clear a line to leave it out.
        </p>
      )}
      <ol ref={list} className="max-h-[70dvh] overflow-y-auto p-2">
        {subtitles.map((subtitle, i) =>
          editing ? (
            <li key={subtitle.id} className="flex items-start gap-2 p-1">
              <button
                type="button"
                // Keeps the cursor in the text.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(subtitle.start, true)}
                aria-label={`Play from ${shortTime(subtitle.start)}`}
                className={`w-16 shrink-0 cursor-pointer rounded-lg py-2 text-sm leading-7 tabular-nums transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:bg-slate-800 ${quietText}`}
              >
                {shortTime(subtitle.start)}
              </button>
              <div className="grow">
                <textarea
                  value={subtitle.text}
                  onChange={(e) => {
                    const text = e.target.value.replace(/\n/g, " ");
                    onChange((lines) => lines.map((l, n) => (n === i ? { ...l, text } : l)));
                  }}
                  onKeyDown={(e) => moveOnEnter(e, i)}
                  onFocus={() => {
                    setChosen(i);
                    if (i !== current) onPick(subtitle.start);
                  }}
                  aria-label={`Subtitle at ${shortTime(subtitle.start)}`}
                  lang={language}
                  dir="auto"
                  rows={2}
                  className={`field-sizing-content block min-h-11 w-full resize-none rounded-xl border px-3 py-2 leading-7 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500 ${
                    i === current
                      ? "border-indigo-300 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                />
                {i === chosen && props.canRetime && (
                  <LineTools
                    lines={subtitles}
                    index={i}
                    onChange={(lines) => onChange(() => lines)}
                    onShow={onPick}
                    video={() => video.current}
                    cursor={() =>
                      list.current?.querySelectorAll("textarea")[i]?.selectionStart ?? 0
                    }
                  />
                )}
              </div>
            </li>
          ) : (
            <li key={subtitle.id} className="flex items-start gap-1">
              <button
                type="button"
                onClick={() => onPick(subtitle.start)}
                aria-current={i === current || undefined}
                className="flex grow cursor-pointer gap-4 rounded-xl p-3 text-left transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 aria-current:bg-indigo-50 dark:hover:bg-slate-800 dark:aria-current:bg-indigo-950"
              >
                <span className={`w-14 shrink-0 text-sm leading-7 tabular-nums ${quietText}`}>
                  {shortTime(subtitle.start)}
                </span>
                <span lang={language} dir="auto" className="min-h-7 grow leading-7">
                  {subtitle.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  start.current = i;
                  onEditing(true);
                }}
                aria-label={`Edit subtitle at ${shortTime(subtitle.start)}`}
                title="Edit"
                className={`shrink-0 cursor-pointer rounded-xl p-4 transition hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:bg-indigo-950 dark:hover:text-indigo-300 ${quietText}`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5 fill-none stroke-current stroke-2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"
                  />
                </svg>
              </button>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}

/** Puts the cursor at the end of a line. */
function focusLine(list: HTMLOListElement | null, line: number): void {
  const field = list?.querySelectorAll("textarea")[line];
  field?.focus();
  field?.setSelectionRange(field.value.length, field.value.length);
}
