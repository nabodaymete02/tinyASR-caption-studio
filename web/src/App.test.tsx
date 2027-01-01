import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import type { Model } from "./api";

const model: Model = {
  id: "tinyasr",
  name: "TinyASR",
  description: "Fast and light.",
  license: "Apache-2.0",
  homepage: "https://example.com",
  languages: [{ code: "hi", name: "Hindi", native: "हिन्दी", error_rate: 10.4, rtl: false }],
  problem: null,
};

const answer = (models: Model[]) => Promise.resolve(Response.json(models));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("shows a model that is ready, with its languages", async () => {
  vi.stubGlobal("fetch", () => answer([model]));
  render(<App />);
  expect(await screen.findByText("Ready")).toBeTruthy();
  expect(screen.getByText("हिन्दी")).toBeTruthy();
});

test("says why a model is not ready", async () => {
  vi.stubGlobal("fetch", () => answer([{ ...model, problem: "Model files are missing" }]));
  render(<App />);
  expect(await screen.findByText("Model files are missing")).toBeTruthy();
  expect(screen.getByText("Not ready")).toBeTruthy();
});

test("can try again when the server does not answer", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError())
    .mockReturnValue(answer([model]));
  vi.stubGlobal("fetch", fetch);
  render(<App />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Ready")).toBeTruthy();
});
