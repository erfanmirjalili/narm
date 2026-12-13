/**
 * Shared JSON body reader for the authenticated API routes.
 *
 * Route handlers have no default body limit, so every endpoint that mutates
 * state must reject oversized payloads itself. `Content-Length` is checked
 * before the body is buffered (cheap rejection), and the decoded UTF-8 byte
 * length is checked after reading because `String.length` counts UTF-16 units
 * and would let a Persian payload grow to roughly twice the intended limit.
 */

const encoder = new TextEncoder();

export const BODY_TOO_LARGE = "حجم درخواست بیش از حد مجاز است.";
export const BODY_NOT_JSON = "بدنهٔ درخواست معتبر نیست.";

export type JsonBody =
  | { ok: true; value: unknown }
  | { ok: false; status: 400 | 413; error: string };

export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<JsonBody> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413, error: BODY_TOO_LARGE };
  }

  const raw = await request.text();
  if (encoder.encode(raw).byteLength > maxBytes) {
    return { ok: false, status: 413, error: BODY_TOO_LARGE };
  }

  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, status: 400, error: BODY_NOT_JSON };
  }
}
