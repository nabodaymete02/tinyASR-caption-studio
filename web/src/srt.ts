import type { Subtitle } from "./api";

const LINE = 42; // characters that fit comfortably on one line

/** 3725.5 becomes 01:02:05,500 */
export function srtTime(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
  const clock = [ms / 3_600_000, (ms / 60_000) % 60, (ms / 1000) % 60].map(two).join(":");
  return `${clock},${String(ms % 1000).padStart(3, "0")}`;
}

/** 65.2 becomes 1:05 */
export function shortTime(seconds: number): string {
  const s = Math.floor(seconds);
  const rest = `${String(Math.floor(s / 60) % 60).padStart(s < 3600 ? 1 : 2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return s < 3600 ? rest : `${Math.floor(s / 3600)}:${rest}`;
}

/** 65.25 becomes 1:05.3 */
export function exactTime(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  return `${shortTime(Math.floor(tenths / 10))}.${tenths % 10}`;
}

/** Breaks a long subtitle into two lines of about the same length. */
export function twoLines(text: string): string {
  if (text.length <= LINE) return text;
  let best = -1;
  for (let i = text.indexOf(" "); i >= 0; i = text.indexOf(" ", i + 1)) {
    if (best < 0 || Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2)) best = i;
  }
  return best < 0 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

/** A subtitle whose text was cleared is left out. */
const withText = (subtitles: Subtitle[]) => subtitles.filter((s) => s.text.trim());

export function toSrt(subtitles: Subtitle[]): string {
  return withText(subtitles)
    .map(
      (s, i) => `${i + 1}\n${srtTime(s.start)} --> ${srtTime(s.end)}\n${twoLines(s.text.trim())}\n`,
    )
    .join("\n");
}

export function toText(subtitles: Subtitle[]): string {
  return withText(subtitles)
    .map((s) => s.text.trim())
    .join("\n");
}

export function saveFile(name: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
