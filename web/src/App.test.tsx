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
