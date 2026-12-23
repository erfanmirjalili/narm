import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  CSP_HEADER,
  CSP_NONCE_HEADER,
} from "./csp";

const nonce = "dGVzdC1ub25jZS0xMjM0NTY3OA==";

describe("content security policy", () => {
  it("requires a nonce for scripts and never allows inline script execution", () => {
    const header = buildContentSecurityPolicy({ nonce });
    const scriptSrc = header
      .split("; ")
      .find((directive) => directive.startsWith("script-src "));

    expect(CSP_HEADER).toBe("Content-Security-Policy");
    expect(CSP_NONCE_HEADER).toBe("x-nonce");
    expect(scriptSrc).toBe(
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    );
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(header).not.toContain("'unsafe-eval'");
    expect(header).not.toContain("\n");
    expect(header).toContain("default-src 'self'");
    expect(header).toContain("object-src 'none'");
    expect(header).toContain("base-uri 'self'");
    expect(header).toContain("form-action 'self'");
    expect(header).toContain("frame-ancestors 'none'");
    expect(header).toContain("style-src 'self' 'unsafe-inline'");
    expect(header).toContain("connect-src 'self'");
  });

  it("allows dev-only eval and websocket connections", () => {
    const dev = buildContentSecurityPolicy({ nonce, isDev: true });

    expect(dev).toContain(
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`,
    );
    expect(dev).toContain("connect-src 'self' ws: wss:");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("upgrades insecure requests only in production", () => {
    expect(
      buildContentSecurityPolicy({ nonce, isProduction: true }),
    ).toContain("upgrade-insecure-requests");
    expect(buildContentSecurityPolicy({ nonce })).not.toContain(
      "upgrade-insecure-requests",
    );
  });

  it("rejects missing or directive-breaking nonces", () => {
    for (const bad of ["", "not a nonce", "abc; script-src 'unsafe-inline'", "a'b"]) {
      expect(() => buildContentSecurityPolicy({ nonce: bad })).toThrow(
        /base64/,
      );
    }
  });
});
