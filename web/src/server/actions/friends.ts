"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/guards";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import {
  acceptFriendRequest,
  declineFriendRequest,
  removeFriend,
  sendFriendRequest,
  SocialError,
} from "@/server/services/friends";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function errorRedirect(error: unknown): never {
  const message =
    error instanceof SocialError
      ? error.message
      : "عملیات انجام نشد. دوباره تلاش کن.";
  redirect(`/friends?error=${encodeURIComponent(message)}`);
}

// Per process; sending is the only friend action that creates rows.
const requestLimiter = createRateLimitStore();
const REQUEST_LIMIT = { limit: 10, windowMs: 60_000 };

export async function sendFriendRequestAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  const limited = consumeRateLimit(requestLimiter, user.id, REQUEST_LIMIT);
  if (!limited.allowed) {
    redirect(
      `/friends?error=${encodeURIComponent("تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.")}`,
    );
  }

  let outcome: string;
  try {
    const result = await sendFriendRequest(user.id, field(formData, "email"));
    outcome =
      result.outcome === "requested"
        ? "sent"
        : result.outcome === "already_friends"
          ? "already-friends"
          : "already-pending";
  } catch (error) {
    errorRedirect(error);
  }

  revalidatePath("/friends");
  redirect(`/friends?ok=${outcome}`);
}

export async function acceptFriendAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  try {
    await acceptFriendRequest(user.id, field(formData, "friendshipId"));
  } catch (error) {
    errorRedirect(error);
  }

  revalidatePath("/friends");
  revalidatePath("/leaderboard");
  redirect("/friends?ok=accepted");
}

export async function declineFriendAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  try {
    await declineFriendRequest(user.id, field(formData, "friendshipId"));
  } catch (error) {
    errorRedirect(error);
  }

  revalidatePath("/friends");
  redirect("/friends?ok=declined");
}

export async function removeFriendAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  try {
    await removeFriend(user.id, field(formData, "friendshipId"));
  } catch (error) {
    errorRedirect(error);
  }

  revalidatePath("/friends");
  revalidatePath("/leaderboard");
  redirect("/friends?ok=removed");
}
