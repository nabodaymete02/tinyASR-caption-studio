import { expect, test } from "vitest";
import { exactTime, shortTime, srtTime, toSrt, toText, twoLines } from "./srt";

test("writes times as SRT needs them", () => {
  expect(srtTime(0)).toBe("00:00:00,000");
  expect(srtTime(3725.5)).toBe("01:02:05,500");
  expect(srtTime(59.9996)).toBe("00:01:00,000");
});

test("writes short times for the list", () => {
  expect(shortTime(5.9)).toBe("0:05");
  expect(shortTime(65.2)).toBe("1:05");
  expect(shortTime(3725)).toBe("1:02:05");
  expect(exactTime(65.25)).toBe("1:05.3");
  expect(exactTime(59.97)).toBe("1:00.0");
});

test("breaks only long subtitles, near the middle", () => {
  expect(twoLines("short text")).toBe("short text");
  expect(twoLines("The green colour in leaves catches the light of the sun")).toBe(
    "The green colour in leaves\ncatches the light of the sun",
  );
  expect(twoLines("x".repeat(60))).toBe("x".repeat(60));
});

test("writes a whole SRT file", () => {
  const subtitles = [
    { start: 1.2, end: 4, text: "नमस्ते" },
    { start: 4.3, end: 7.1, text: "धन्यवाद" },
  ];
  expect(toSrt(subtitles)).toBe(
    "1\n00:00:01,200 --> 00:00:04,000\nनमस्ते\n\n2\n00:00:04,300 --> 00:00:07,100\nधन्यवाद\n",
  );
});

test("leaves out a subtitle that was cleared", () => {
  const subtitles = [
    { start: 1, end: 2, text: " " },
    { start: 3, end: 4, text: "hello " },
  ];
  expect(toSrt(subtitles)).toBe("1\n00:00:03,000 --> 00:00:04,000\nhello\n");
  expect(toText(subtitles)).toBe("hello");
});
