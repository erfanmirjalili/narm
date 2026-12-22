import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type EmailProvider = "resend" | "outbox" | "console";

/**
 * Transport selection:
 * - `EMAIL_PROVIDER=resend` uses Resend's HTTPS API (RESEND_API_KEY + EMAIL_FROM).
 * - `EMAIL_PROVIDER=outbox` writes JSON files to EMAIL_OUTBOX_DIR for local work
 *   and E2E tests; the raw reset link never needs a real inbox.
 * - `EMAIL_PROVIDER=console` prints the message to the server console.
 * Without an explicit provider, a configured Resend key wins; production fails
 * closed, while local development falls back to the outbox.
 */
export function resolveEmailProvider(): EmailProvider {
  const explicit = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (explicit === "resend" || explicit === "outbox" || explicit === "console") {
    return explicit;
  }
  if (explicit) {
    throw new Error(
      `Unsupported EMAIL_PROVIDER "${explicit}". Use resend, outbox or console.`,
    );
  }
  if (process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()) {
    return "resend";
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "No email provider configured. Set EMAIL_PROVIDER=resend with RESEND_API_KEY and EMAIL_FROM.",
    );
  }
  return "outbox";
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const provider = resolveEmailProvider();
  if (provider === "resend") {
    await sendWithResend(message);
    return;
  }
  if (provider === "console") {
    console.info(
      `[email:console] to=${message.to} subject=${message.subject}\n${message.text}`,
    );
    return;
  }
  await sendToOutbox(message);
}

async function sendToOutbox(message: EmailMessage): Promise<void> {
  const directory =
    process.env.EMAIL_OUTBOX_DIR?.trim() ||
    path.join(process.cwd(), ".local", "outbox");
  await mkdir(directory, { recursive: true });
  const file = path.join(
    directory,
    `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}.json`,
  );
  await writeFile(
    file,
    JSON.stringify({ ...message, createdAt: new Date().toISOString() }, null, 2),
    "utf8",
  );
  console.info(`[email:outbox] saved ${file}`);
}

async function sendWithResend(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    throw new Error(
      "RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend.",
    );
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new Error(
      `Resend could not send the email (status ${response.status})${detail ? `: ${detail}` : ""}`,
    );
  }
}
