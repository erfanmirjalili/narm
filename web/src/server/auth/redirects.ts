/**
 * Only allow same-origin relative redirects after login.
 * Prevents open-redirect tricks such as `//evil.example` or `/\\evil.example`.
 */
export const DEFAULT_RETURN_TO = "/courses";

export function safeReturnTo(
  value: string | null | undefined,
  fallback: string = DEFAULT_RETURN_TO,
): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  if (value.includes("\\")) return fallback;
  return value;
}
