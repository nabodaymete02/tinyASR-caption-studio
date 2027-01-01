import { join, type Line, retime, split } from "./lines";
import { exactTime } from "./srt";
import { quietText } from "./ui";

/** The timing, split and join buttons under the line being edited. */
export function LineTools(props: {
  lines: Line[];
  index: number;
  onChange: (lines: Line[]) => void;
  /** Shows this moment of the video. */
  onShow: (seconds: number) => void;
  video: () => HTMLVideoElement | null;
  cursor: () => number;
}) {
  const { lines, index, onChange, onShow, video, cursor } = props;
  const line = lines[index];
  if (!line) return null;

  const move = (edge: "start" | "end", to: number) => {
    const length = video()?.duration;
    const changed = retime(
      lines,
      index,
      edge,
      to,
      length && Number.isFinite(length) ? length : undefined,
    );
    onChange(changed);
    if (edge === "start") onShow(changed[index]?.start ?? to);
  };

  return (
    // Keeps the cursor in the text.
    <fieldset
      aria-label="Timing"
      onMouseDown={(e) => e.preventDefault()}
      className="mt-2 grid gap-1.5"
    >
      {(["start", "end"] as const).map((edge) => {
        const name = edge === "start" ? "Start" : "End";
        // Whole tenths of a second, as shown.
        const tenths = Math.round(line[edge] * 10);
        return (
          <div key={edge} className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className={`w-10 ${quietText}`}>{name}</span>
            <Tool label={`${name} earlier`} onPress={() => move(edge, (tenths - 1) / 10)}>
              −
            </Tool>
            <output aria-label={`${name} time`} className="w-16 text-center tabular-nums">
              {exactTime(line[edge])}
            </output>
            <Tool label={`${name} later`} onPress={() => move(edge, (tenths + 1) / 10)}>
              +
            </Tool>
            <Tool
              label={`${name} at the video's time`}
              onPress={() => move(edge, video()?.currentTime ?? line[edge])}
            >
              Use video time
            </Tool>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1.5 text-sm">
        <Tool
          disabled={!/\S\s+\S/.test(line.text)}
          onPress={() => onChange(split(lines, index, cursor()))}
        >
          Split at cursor
        </Tool>
        <Tool disabled={index === lines.length - 1} onPress={() => onChange(join(lines, index))}>
          Join with next
        </Tool>
      </div>
    </fieldset>
  );
}

function Tool(props: {
  children: string;
  onPress: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={props.onPress}
      disabled={props.disabled}
      aria-label={props.label}
      title={props.label}
      className="h-8 min-w-8 cursor-pointer rounded-lg border border-slate-300 px-2.5 transition enabled:hover:border-indigo-400 enabled:hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:enabled:hover:bg-slate-800"
    >
      {props.children}
    </button>
  );
}
