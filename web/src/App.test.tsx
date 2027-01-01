import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import * as api from "./api";
import * as srt from "./srt";

const model: api.Model = {
  id: "tinyasr",
  name: "TinyASR",
  description: "Fast and light.",
  license: "Apache-2.0",
  homepage: "https://example.com",
  languages: [{ code: "hi", name: "Hindi", native: "हिन्दी", error_rate: 10.4, rtl: false }],
  problem: null,
};
const video = new File(["x"], "my lecture.mp4", { type: "video/mp4" });

let send: (event: api.JobEvent) => void;

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = () => "blob:x";
  URL.revokeObjectURL = () => {};
  vi.spyOn(api, "getModels").mockResolvedValue([model]);
  vi.spyOn(api, "createJob").mockResolvedValue("job1");
  vi.spyOn(api, "deleteJob").mockReturnValue();
  vi.spyOn(api, "followJob").mockImplementation((_, onEvent) => {
    send = onEvent;
    return () => {};
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

async function start() {
  render(<App />);
  fireEvent.click(await screen.findByLabelText(/Hindi/));
  fireEvent.change(screen.getByLabelText(/Drop a video/), { target: { files: [video] } });
  fireEvent.click(button("Create subtitles"));
  await vi.waitFor(() => expect(api.followJob).toHaveBeenCalled());
}

test("needs a file and a language before it starts", async () => {
  render(<App />);
  await screen.findByText("TinyASR");
  expect(button("Create subtitles").disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/Hindi/));
  expect(button("Create subtitles").disabled).toBe(true);
});

test("shows subtitles as they come, then saves them", async () => {
  const save = vi.spyOn(srt, "saveFile").mockReturnValue();
  await start();
  send({ type: "subtitle", start: 1, end: 2, text: "नमस्ते" });
  expect(await screen.findByText("नमस्ते")).toBeTruthy();
  expect(button("Save SRT").disabled).toBe(true);
  send({ type: "done" });
  expect(await screen.findByText("Your subtitles are ready")).toBeTruthy();
  fireEvent.click(button("Save SRT"));
  expect(save).toHaveBeenCalledWith("my lecture.srt", expect.stringContaining("नमस्ते"));
});

test("shows what went wrong and can try again", async () => {
  await start();
  send({ type: "error", message: "This video has no sound." });
  expect(await screen.findByText("This video has no sound.")).toBeTruthy();
  fireEvent.click(button("Try again"));
  await vi.waitFor(() => expect(api.createJob).toHaveBeenCalledTimes(2));
});

test("cancelling deletes the job and goes back", async () => {
  await start();
  fireEvent.click(button("Cancel"));
  expect(api.deleteJob).toHaveBeenCalledWith("job1");
  expect(await screen.findByText("Create subtitles")).toBeTruthy();
});

test("says so when no speech was found", async () => {
  await start();
  send({ type: "done" });
  expect(await screen.findByText("No speech was found")).toBeTruthy();
});

test("can try again when the server does not answer", async () => {
  vi.mocked(api.getModels).mockRejectedValueOnce(new TypeError());
  render(<App />);
  await screen.findByRole("alert");
  fireEvent.click(button("Try again"));
  expect(await screen.findByText("TinyASR")).toBeTruthy();
});

test("corrects a subtitle with the on-screen keyboard", async () => {
  const save = vi.spyOn(srt, "saveFile").mockReturnValue();
  await start();
  send({ type: "subtitle", start: 1, end: 2, text: "पहला" });
  send({ type: "subtitle", start: 3, end: 4, text: "दूसर" });
  await screen.findByText("दूसर");
  fireEvent.click(button("Edit subtitle at 0:03"));
  const line = screen.getByLabelText<HTMLTextAreaElement>("Subtitle at 0:03");
  expect(document.activeElement).toBe(line);

  line.setSelectionRange(line.value.length, line.value.length);
  fireEvent.click(button("ा"));
  fireEvent.click(button("Space"));
  fireEvent.click(button("ABC"));
  fireEvent.click(button("Shift"));
  fireEvent.click(button("O"));
  fireEvent.click(button("k"));
  fireEvent.click(button("k"));
  fireEvent.click(button("Delete"));
  expect(line.value).toBe("दूसरा Ok");

  // A subtitle that arrives later does not undo the correction.
  send({ type: "subtitle", start: 5, end: 6, text: "तीसरा" });
  await screen.findByLabelText("Subtitle at 0:05");
  send({ type: "done" });
  await screen.findByText("Your subtitles are ready");
  fireEvent.click(button("Done"));
  // In the list and on the video.
  expect(screen.getAllByText("दूसरा Ok")).toHaveLength(2);

  const ask = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(button("New video"));
  expect(ask).toHaveBeenCalledTimes(1);
  fireEvent.click(button("Save SRT"));
  expect(save).toHaveBeenCalledWith("my lecture.srt", expect.stringContaining("दूसरा Ok"));
  fireEvent.click(button("New video"));
  expect(ask).toHaveBeenCalledTimes(1);
});

test("changes the times of a subtitle, splits it and joins it", async () => {
  const save = vi.spyOn(srt, "saveFile").mockReturnValue();
  await start();
  send({ type: "subtitle", start: 1, end: 3, text: "एक दो" });
  send({ type: "subtitle", start: 3, end: 5, text: "तीन" });
  await screen.findByText("तीन");
  fireEvent.click(button("Edit subtitle at 0:01"));
  expect(screen.queryByText("Join with next")).toBeNull();
  send({ type: "done" });
  await screen.findByText("Your subtitles are ready");

  fireEvent.click(button("Start later"));
  fireEvent.click(button("End earlier"));
  expect(screen.getByLabelText("Start time").textContent).toBe("0:01.1");
  expect(screen.getByLabelText("End time").textContent).toBe("0:02.9");
  fireEvent.click(button("Split at cursor"));
  expect(screen.getAllByRole("textbox")).toHaveLength(3);
  fireEvent.click(button("Join with next"));
  fireEvent.click(button("Join with next"));
  fireEvent.click(button("Save SRT"));
  expect(save).toHaveBeenCalledWith(
    "my lecture.srt",
    "1\n00:00:01,100 --> 00:00:05,000\nएक दो तीन\n",
  );
});
