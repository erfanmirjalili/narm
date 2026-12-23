"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { requireUser } from "@/server/auth/guards";
import { joinCurrentLeague, leaveCurrentLeague } from "@/server/services/leagues";

const leagueToggleLimiter = createRateLimitStore();
const LEAGUE_TOGGLE_LIMIT = { limit: 20, windowMs: 60_000 };
const TOO_MANY = "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.";

export async function joinLeagueAction(): Promise<void> {
  const user = await requireUser("/league");

  const limited = consumeRateLimit(
    leagueToggleLimiter,
    user.id,
    LEAGUE_TOGGLE_LIMIT,
  );
  if (!limited.allowed) {
    redirect(`/league?error=${encodeURIComponent(TOO_MANY)}`);
  }

  await joinCurrentLeague(user.id);
  revalidatePath("/league");
  redirect("/league?ok=joined");
}

export async function leaveLeagueAction(): Promise<void> {
  const user = await requireUser("/league");

  const limited = consumeRateLimit(
    leagueToggleLimiter,
    user.id,
    LEAGUE_TOGGLE_LIMIT,
  );
  if (!limited.allowed) {
    redirect(`/league?error=${encodeURIComponent(TOO_MANY)}`);
  }

  await leaveCurrentLeague(user.id);
  revalidatePath("/league");
  redirect("/league?ok=left");
}
