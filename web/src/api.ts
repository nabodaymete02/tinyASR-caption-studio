export type Language = {
  code: string;
  name: string;
  native: string;
  error_rate: number;
  rtl: boolean;
};

export type Model = {
  id: string;
  name: string;
  description: string;
  license: string;
  homepage: string;
  languages: Language[];
  /** Why the model cannot be used now; null when it is ready. */
  problem: string | null;
};

export type Subtitle = { start: number; end: number; text: string };

export type JobEvent =
  | { type: "waiting" }
  | { type: "progress"; percent: number }
  | ({ type: "subtitle" } & Subtitle)
  | { type: "done" }
  | { type: "error"; message: string };

const NO_SERVER = "The server is not answering. Check that it is running.";

export async function getModels(signal?: AbortSignal): Promise<Model[]> {
  const response = await fetch("/api/models", { signal });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}

/** Sends the file and returns the job's id. Uses XMLHttpRequest because fetch cannot report upload progress. */
export function createJob(
  file: File,
  model: string,
  language: string,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/jobs?${new URLSearchParams({ model, language })}`);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.responseType = "json";
    request.upload.onprogress = (e) => onProgress(Math.round((100 * e.loaded) / e.total));
    request.onload = () => {
      if (request.status === 202) resolve(request.response.id);
      else reject(new Error(request.response?.detail ?? NO_SERVER));
    };
    request.onerror = () => reject(new Error("The upload was interrupted. Please try again."));
    signal.addEventListener("abort", () => request.abort());
    request.send(file);
  });
}

/** Calls onEvent for everything the job reports. Returns a function that stops listening. */
export function followJob(id: string, onEvent: (event: JobEvent) => void): () => void {
  const source = new EventSource(`/api/jobs/${id}/events`);
  source.onmessage = (message) => {
    const event: JobEvent = JSON.parse(message.data);
    if (event.type === "done" || event.type === "error") source.close();
    onEvent(event);
  };
  source.onerror = () => {
    // The browser reconnects by itself after a short break. CLOSED means the job no longer exists.
    if (source.readyState === EventSource.CLOSED) {
      onEvent({ type: "error", message: "The server stopped before the subtitles were finished." });
    }
  };
  return () => source.close();
}

export function deleteJob(id: string): void {
  // keepalive lets this finish even when the page is closing. The server also deletes old jobs by itself.
  fetch(`/api/jobs/${id}`, { method: "DELETE", keepalive: true }).catch(() => {});
}
