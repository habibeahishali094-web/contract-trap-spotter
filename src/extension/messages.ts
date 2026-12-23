import type { AnalyzeResult } from "../core/analyze";

export type Request =
  | { type: "cts:load" }
  | { type: "cts:status" }
  | { type: "cts:options" }
  | { type: "cts:analyze"; text: string; hiddenText: string }
  | { type: "cts:agent"; body: string };

export type Response =
  | { ok: true; loaded: true }
  | { ok: true; hasKey: boolean }
  | { ok: true; result: AnalyzeResult }
  | { ok: true; status: number; body: string }
  | { ok: false; error: string };

export interface Settings {
  apiKey: string;
  llmModel: string;
  jevModel: string;
  useJev: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  llmModel: "google/gemma-4-26b-a4b-it",
  jevModel: "typesafe/jev-1.13",
  useJev: true
};

export const API_BASE = "https://openrouter.ai/api/v1";
