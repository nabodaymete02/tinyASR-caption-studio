import { expect, test } from "vitest";
import { join, type Line, retime, split } from "./lines";

const lines: Line[] = [
  { id: 0, start: 1, end: 3, text: "one two" },
  { id: 1, start: 3, end: 5, text: "three four five six" },
  { id: 2, start: 7, end: 8, text: "seven" },
];
const times = (result: Line[]) => result.map((l) => [l.start, l.end]);

test("moves the line before or after out of the way", () => {
  expect(times(retime(lines, 1, "start", 2.5))).toEqual([
    [1, 2.5],
    [2.5, 5],
    [7, 8],
  ]);
  expect(times(retime(lines, 1, "end", 7.5))).toEqual([
    [1, 3],
    [3, 7.5],
    [7.5, 8],
  ]);
  expect(times(retime(lines, 1, "start", 3.5))).toEqual([
    [1, 3],
    [3.5, 5],
    [7, 8],
  ]);
});

test("never makes a line too short or puts it outside the video", () => {
  expect(times(retime(lines, 1, "start", 0))[1]).toEqual([1.2, 5]);
  expect(times(retime(lines, 1, "start", 9))[1]).toEqual([4.8, 5]);
  expect(times(retime(lines, 1, "end", 99))).toEqual([
    [1, 3],
    [3, 7.8],
    [7.8, 8],
  ]);
  expect(times(retime(lines, 0, "start", -1))[0]).toEqual([0, 3]);
  expect(times(retime(lines, 2, "end", 99, 9.5))[2]).toEqual([7, 9.5]);
});

test("splits at the space nearest the cursor, or in the middle", () => {
  const texts = (cursor: number) =>
    split(lines, 1, cursor)
      .slice(1, 3)
      .map((l) => l.text);
  expect(texts(4)).toEqual(["three", "four five six"]);
  expect(texts(19)).toEqual(["three four", "five six"]);
  const result = split(lines, 1, 19);
  expect(result).toHaveLength(4);
  expect(result[1]?.end).toBe(result[2]?.start);
  expect(result[2]?.end).toBe(5);
  expect(new Set(result.map((l) => l.id)).size).toBe(4);
  expect(split(lines, 2, 2)).toBe(lines);
});

test("joins a line with the next one", () => {
  expect(join(lines, 0)[0]).toEqual({
    id: 0,
    start: 1,
    end: 5,
    text: "one two three four five six",
  });
  expect(join(lines, 2)).toBe(lines);
});
