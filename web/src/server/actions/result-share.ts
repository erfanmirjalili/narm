"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/guards";
import {
  createResultShare,
  ResultShareError,
  revokeResultShare,
} from "@/server/services/result-share";

export type ShareActionResult = { error: string } | undefined;

/**
 * Creates (or reuses) the public link for one attempt, then opens its page.
 * The attempt id comes from the learner's own result response; ownership is
 * checked again on the server.
 */
export async function shareAttemptAction(
  attemptId: string,
  showName: boolean,
): Promise<ShareActionResult> {
  const user = await requireUser();

  let token: string;
  try {
    ({ token } = await createResultShare({
      userId: user.id,
      attemptId,
      showName,
    }));
  } catch (error) {
    if (error instanceof ResultShareError) {
      return { error: error.message };
    }
    throw error;
  }

  redirect(`/r/${token}`);
}

/** Revokes the public link from the shared page itself; owners only. */
export async function revokeShareAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const token = formData.get("token");

  if (typeof token === "string" && token.length > 0) {
    await revokeResultShare(token, user.id);
  }

  redirect("/dashboard");
}
