import type { Subtitle } from "./api";

/** A subtitle that can be edited. The id stays the same when its times change. */
export type Line = Subtitle & { id: number };

const SHORTEST = 0.2; // seconds

/** Changes when a line starts or ends. The line before or after it gives way, so two never show at once. */
export function retime(
  lines: Line[],
  i: number,
  edge: "start" | "end",
  to: number,
  videoLength = Number.POSITIVE_INFINITY,
): Line[] {
  const line = lines[i];
  if (!line) return lines;
  const before = lines[i - 1];
  const after = lines[i + 1];
  const [from, until] =
    edge === "start"
      ? [before ? before.start + SHORTEST : 0, line.end - SHORTEST]
      : [line.start + SHORTEST, after ? after.end - SHORTEST : videoLength];
  if (from > until) return lines;
  const time = Math.round(Math.min(Math.max(to, from), until) * 1000) / 1000;

  return lines.map((other) => {
    if (other === line) return { ...line, [edge]: time };
    if (edge === "start" && other === before) return { ...before, end: Math.min(before.end, time) };
    if (edge === "end" && other === after) return { ...after, start: Math.max(after.start, time) };
    return other;
  });
}

/** Splits a line in two at the space nearest the cursor, or near its middle when the cursor is at an end. */
export function split(lines: Line[], i: number, cursor: number): Line[] {
  const line = lines[i];
  if (!line) return lines;
  const atAnEnd = !line.text.slice(0, cursor).trim() || !line.text.slice(cursor).trim();
  const target = atAnEnd ? line.text.length / 2 : cursor;
  let space = -1;
  for (const { index } of line.text.matchAll(/\s/g)) {
    const words = line.text.slice(0, index).trim() && line.text.slice(index).trim();
    if (words && (space < 0 || Math.abs(index - target) < Math.abs(space - target))) space = index;
  }
  if (space < 0) return lines;

  // Longer text takes longer to say.
  const time = line.start + ((line.end - line.start) * space) / line.text.length;
  const middle = Math.round(time * 1000) / 1000;
  const id = Math.max(...lines.map((l) => l.id)) + 1;
  return [
    ...lines.slice(0, i),
    { ...line, end: middle, text: line.text.slice(0, space).trim() },
    { id, start: middle, end: line.end, text: line.text.slice(space).trim() },
    ...lines.slice(i + 1),
  ];
}

/** Joins a line with the one after it. */
export function join(lines: Line[], i: number): Line[] {
  const line = lines[i];
  const after = lines[i + 1];
  if (!line || !after) return lines;
  const text = `${line.text.trim()} ${after.text.trim()}`.trim();
  return [...lines.slice(0, i), { ...line, end: after.end, text }, ...lines.slice(i + 2)];
}
