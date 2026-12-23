/**
 * Pure Content Security Policy construction. The nonce is generated per
 * request by `src/proxy.ts` and handed to the root layout through `x-nonce`.
 * Inline scripts (the pre-paint theme bootstrap and Next.js flight payloads)
 * must carry the matching nonce; no `'unsafe-inline'` is allowed for scripts.
 */
export const CSP_NONCE_HEADER = "x-nonce";
export const CSP_HEADER = "Content-Security-Policy";

const BASE64_NONCE = /^[A-Za-z0-9+/]+={0,2}$/;

export type CspOptions = {
  nonce: string;
  isDev?: boolean;
  isProduction?: boolean;
};

export function buildContentSecurityPolicy({
  nonce,
  isDev = false,
  isProduction = false,
}: CspOptions): string {
  if (!BASE64_NONCE.test(nonce)) {
    throw new Error("CSP nonce must be a non-empty base64 value.");
  }

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // React inline style attributes (progress widths, theme swatches, OG
    // cards) still require inline styles; they are not script execution.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    isDev ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
