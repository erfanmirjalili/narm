import { afterEach, describe, expect, it } from "vitest";
import { getLlmMaxAttempts, getLlmTimeoutMs } from "./runtime-config";

const originalTimeout = process.env.LLM_TIMEOUT_MS;
const originalAttempts = process.env.LLM_MAX_ATTEMPTS;

afterEach(() => {
  if (originalTimeout === undefined) delete process.env.LLM_TIMEOUT_MS;
  else process.env.LLM_TIMEOUT_MS = originalTimeout;

  if (originalAttempts === undefined) delete process.env.LLM_MAX_ATTEMPTS;
  else process.env.LLM_MAX_ATTEMPTS = originalAttempts;
});

describe("getLlmTimeoutMs", () => {
  it("keeps the feature default when the env var is unset", () => {
    delete process.env.LLM_TIMEOUT_MS;

    expect(getLlmTimeoutMs(8000)).toBe(8000);
    expect(getLlmTimeoutMs(6000)).toBe(6000);
  });

  it("reads a valid override", () => {
    process.env.LLM_TIMEOUT_MS = "20000";

    expect(getLlmTimeoutMs(8000)).toBe(20000);
  });

  it("clamps unsafe values into a safe range", () => {
    process.env.LLM_TIMEOUT_MS = "10";
    expect(getLlmTimeoutMs(8000)).toBe(1000);

    process.env.LLM_TIMEOUT_MS = "999999";
    expect(getLlmTimeoutMs(8000)).toBe(60000);
  });

  it("ignores invalid values", () => {
    process.env.LLM_TIMEOUT_MS = "soon";

    expect(getLlmTimeoutMs(8000)).toBe(8000);
  });
});

describe("getLlmMaxAttempts", () => {
  it("defaults to one retry", () => {
    delete process.env.LLM_MAX_ATTEMPTS;

    expect(getLlmMaxAttempts()).toBe(2);
  });

  it("can disable retries for slow free-tier providers", () => {
    process.env.LLM_MAX_ATTEMPTS = "1";

    expect(getLlmMaxAttempts()).toBe(1);
  });

  it("clamps attempts between one and three", () => {
    process.env.LLM_MAX_ATTEMPTS = "0";
    expect(getLlmMaxAttempts()).toBe(1);

    process.env.LLM_MAX_ATTEMPTS = "10";
    expect(getLlmMaxAttempts()).toBe(3);
  });

  it("ignores invalid values", () => {
    process.env.LLM_MAX_ATTEMPTS = "many";

    expect(getLlmMaxAttempts()).toBe(2);
  });
});
