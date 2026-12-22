"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/guards";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { field, redirectActionError } from "@/server/actions/shared";
import {
  acceptFriendInvite,
  createFriendInvite,
  revokeFriendInvite,
} from "@/server/services/friend-invites";
import {
  acceptFriendRequest,
  declineFriendRequest,
  removeFriend,
  sendFriendRequest,
  SocialError,
} from "@/server/services/friends";

// Per process; sending is the only friend action that creates rows.
const requestLimiter = createRateLimitStore();
const REQUEST_LIMIT = { limit: 10, windowMs: 60_000 };
const inviteLimiter = createRateLimitStore();
const INVITE_LIMIT = { limit: 10, windowMs: 60_000 };
const inviteAcceptLimiter = createRateLimitStore();
const INVITE_ACCEPT_LIMIT = { limit: 20, windowMs: 60_000 };
const TOO_MANY = "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.";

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
    redirectActionError("/friends", SocialError, error);
  }

  revalidatePath("/friends");
  redirect(`/friends?ok=${outcome}`);
}

export async function acceptFriendAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  try {
    await acceptFriendRequest(user.id, field(formData, "friendshipId"));
  } catch (error) {
    redirectActionError("/friends", SocialError, error);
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
    redirectActionError("/friends", SocialError, error);
  }

  revalidatePath("/friends");
  redirect("/friends?ok=declined");
}

export async function removeFriendAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  try {
    await removeFriend(user.id, field(formData, "friendshipId"));
  } catch (error) {
    redirectActionError("/friends", SocialError, error);
  }

  revalidatePath("/friends");
  revalidatePath("/leaderboard");
  redirect("/friends?ok=removed");
}

/** Creates or rotates the signed-in learner's shareable friend-invite link. */
export async function createFriendInviteAction(): Promise<void> {
  const user = await requireUser("/friends");

  const limited = consumeRateLimit(inviteLimiter, user.id, INVITE_LIMIT);
  if (!limited.allowed) {
    redirect(`/friends?error=${encodeURIComponent(TOO_MANY)}`);
  }

  await createFriendInvite(user.id);
  revalidatePath("/friends");
  redirect("/friends?ok=invite-created");
}

export async function revokeFriendInviteAction(): Promise<void> {
  const user = await requireUser("/friends");
  await revokeFriendInvite(user.id);
  revalidatePath("/friends");
  redirect("/friends?ok=invite-revoked");
}

/** Accepts an invite link as the signed-in visitor. */
export async function acceptFriendInviteAction(formData: FormData): Promise<void> {
  const token = field(formData, "token");
  const user = await requireUser(`/invite/${encodeURIComponent(token)}`);

  const limited = consumeRateLimit(inviteAcceptLimiter, user.id, INVITE_ACCEPT_LIMIT);
  if (!limited.allowed) {
    redirect(`/friends?error=${encodeURIComponent(TOO_MANY)}`);
  }

  let outcome: "accepted" | "already_friends";
  try {
    const result = await acceptFriendInvite(user.id, token);
    outcome = result.outcome;
  } catch (error) {
    redirectActionError("/friends", SocialError, error);
  }

  revalidatePath("/friends");
  revalidatePath("/leaderboard");
  redirect(
    `/friends?ok=${outcome === "accepted" ? "invite-accepted" : "already-friends"}`,
  );
}
