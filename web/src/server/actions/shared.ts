import "server-only";
import { redirect } from "next/navigation";

const GENERIC_ACTION_ERROR = "عملیات انجام نشد. دوباره تلاش کن.";

/** Reads a form field as text; missing/non-string values become an empty string. */
export function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Reads a checkbox field the way HTML submits it. */
export function checked(formData: FormData, name: string): boolean {
  return formData.get(name) === "on";
}

/**
 * Sends the learner back to `path` with a Persian error message.
 *
 * Only the module's own domain error is surfaced to the client; anything else
 * gets a generic fallback so internal failures are never leaked. The message is
 * always URL-encoded because it is Persian and may contain spaces.
 */
export function redirectActionError(
  path: string,
  ErrorType: new (...args: never[]) => Error,
  error: unknown,
): never {
  const message = error instanceof ErrorType ? error.message : GENERIC_ACTION_ERROR;
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}
