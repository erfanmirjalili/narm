import { afterEach, describe, expect, it } from "vitest";
import { isFeatureEnabled, type FeatureName } from "./features";

const ENV_KEYS: Record<FeatureName, string> = {
  caseFiles: "FEATURE_CASE_FILES",
  petMistakes: "FEATURE_PET_MISTAKES",
  conceptualFeedback: "FEATURE_CONCEPTUAL_FEEDBACK",
  arena: "FEATURE_ARENA",
};

const original = new Map<string, string | undefined>();

for (const key of Object.values(ENV_KEYS)) {
  original.set(key, process.env[key]);
}

afterEach(() => {
  for (const [key, value] of original) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("isFeatureEnabled", () => {
  it("defaults every sprint-6 feature to enabled when env is missing", () => {
    for (const name of Object.keys(ENV_KEYS) as FeatureName[]) {
      delete process.env[ENV_KEYS[name]];
      expect(isFeatureEnabled(name)).toBe(true);
    }
  });

  it("disables on false/0/off/no case-insensitively with whitespace", () => {
    for (const value of ["false", "FALSE", "0", "off", " Off ", "no", "NO"]) {
      process.env.FEATURE_CASE_FILES = value;
      expect(isFeatureEnabled("caseFiles")).toBe(false);
    }
  });

  it("keeps enabled for other values such as true/1/on", () => {
    for (const value of ["true", "1", "on", "yes", "anything"]) {
      process.env.FEATURE_PET_MISTAKES = value;
      expect(isFeatureEnabled("petMistakes")).toBe(true);
    }
  });

  it("checks each flag independently", () => {
    process.env.FEATURE_CASE_FILES = "false";
    process.env.FEATURE_PET_MISTAKES = "1";
    delete process.env.FEATURE_CONCEPTUAL_FEEDBACK;
    expect(isFeatureEnabled("caseFiles")).toBe(false);
    expect(isFeatureEnabled("petMistakes")).toBe(true);
    expect(isFeatureEnabled("conceptualFeedback")).toBe(true);
  });
});
