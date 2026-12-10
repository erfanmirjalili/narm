import { describe, expect, it } from "vitest";
import { DEFAULT_RETURN_TO, safeReturnTo } from "./redirects";

describe("safeReturnTo", () => {
  it("keeps a normal relative path", () => {
    expect(safeReturnTo("/courses/system-design-basics")).toBe(
      "/courses/system-design-basics",
    );
  });

  it("falls back for empty input", () => {
    expect(safeReturnTo(null)).toBe(DEFAULT_RETURN_TO);
    expect(safeReturnTo(undefined)).toBe(DEFAULT_RETURN_TO);
    expect(safeReturnTo("")).toBe(DEFAULT_RETURN_TO);
  });

  it("rejects absolute URLs", () => {
    expect(safeReturnTo("https://evil.example")).toBe(DEFAULT_RETURN_TO);
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeReturnTo("//evil.example")).toBe(DEFAULT_RETURN_TO);
  });

  it("rejects backslash tricks", () => {
    expect(safeReturnTo("/\\evil.example")).toBe(DEFAULT_RETURN_TO);
  });

  it("accepts a custom fallback", () => {
    expect(safeReturnTo("https://evil.example", "/")).toBe("/");
  });
});
