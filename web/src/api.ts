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

export async function getModels(signal?: AbortSignal): Promise<Model[]> {
  const response = await fetch("/api/models", { signal });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}
