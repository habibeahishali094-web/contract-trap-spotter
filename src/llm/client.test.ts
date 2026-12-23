import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createOpenAICompatibleClient } from "./client";

describe("createOpenAICompatibleClient", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("completes request with response_format json_object on success", async () => {
    let capturedBody: any;
    globalThis.fetch = vi.fn().mockImplementation(async (url, init) => {
      capturedBody = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: "{\"findings\": []}" } }]
        })
      };
    });

    const client = createOpenAICompatibleClient({
      baseUrl: "https://api.test.com/v1",
      model: "test-model",
      apiKey: "test-key"
    });

    const result = await client.complete("system prompt", "user prompt");
    expect(result).toBe("{\"findings\": []}");
    expect(capturedBody.response_format).toEqual({ type: "json_object" });
    expect(capturedBody.model).toBe("test-model");
  });

  it("strips markdown code fence if returned by model", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: "```json\n{\"findings\": []}\n```" } }]
      })
    });

    const client = createOpenAICompatibleClient({
      baseUrl: "https://api.test.com/v1",
      model: "test-model",
      apiKey: "test-key"
    });

    const result = await client.complete("system prompt", "user prompt");
    expect(result).toBe("{\"findings\": []}");
  });

  it("retries once without response_format when provider returns HTTP 400 on JSON mode", async () => {
    const bodies: any[] = [];
    let callCount = 0;

    globalThis.fetch = vi.fn().mockImplementation(async (url, init) => {
      callCount++;
      bodies.push(JSON.parse(init.body));
      if (callCount === 1) {
        // Provider rejects response_format with HTTP 400
        return {
          ok: false,
          status: 400,
          statusText: "Bad Request: response_format not supported"
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: "{\"findings\": []}" } }]
        })
      };
    });

    const client = createOpenAICompatibleClient({
      baseUrl: "https://api.test.com/v1",
      model: "test-model",
      apiKey: "test-key"
    });

    const result = await client.complete("system prompt", "user prompt");
    expect(result).toBe("{\"findings\": []}");
    expect(callCount).toBe(2);
    expect(bodies[0].response_format).toEqual({ type: "json_object" });
    expect(bodies[1].response_format).toBeUndefined();
  });

  it("throws error without retrying on other HTTP errors like 500 or 401", async () => {
    let callCount = 0;
    globalThis.fetch = vi.fn().mockImplementation(async () => {
      callCount++;
      return {
        ok: false,
        status: 500,
        statusText: "Internal Server Error"
      };
    });

    const client = createOpenAICompatibleClient({
      baseUrl: "https://api.test.com/v1",
      model: "test-model",
      apiKey: "test-key"
    });

    await expect(client.complete("sys", "usr")).rejects.toThrow("HTTP Error: 500");
    expect(callCount).toBe(1);
  });
});
