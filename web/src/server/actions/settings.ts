"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { settingsSchema } from "@/domain/validation/settings";
import { requireUser } from "@/server/auth/guards";
import { saveUserSettings } from "@/server/services/settings";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function updateSettingsAction(formData: FormData): Promise<void> {
  const user = await requireUser("/settings");

  const parsed = settingsSchema.safeParse({
    name: field(formData, "name"),
    avatar: field(formData, "avatar"),
    timeZone: field(formData, "timeZone"),
    soundEnabled: formData.get("soundEnabled") === "on",
    petMuted: formData.get("petMuted") === "on",
    quietHoursStart: field(formData, "quietHoursStart"),
    quietHoursEnd: field(formData, "quietHoursEnd"),
  });

  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "تنظیمات معتبر نیست. دوباره تلاش کن.";
    redirect(`/settings?error=${encodeURIComponent(message)}`);
  }

  await saveUserSettings(user.id, parsed.data);

  // The header (name/avatar), dashboard day state and leaderboard all read
  // these values, so the whole app shell is refreshed.
  revalidatePath("/", "layout");
  redirect("/settings?saved=1");
}
