"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changePasswordSchema, settingsSchema } from "@/domain/validation/settings";
import { requireUser } from "@/server/auth/guards";
import { field } from "@/server/actions/shared";
import {
  changeUserPassword,
  PasswordChangeError,
  saveUserSettings,
} from "@/server/services/settings";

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
    studyReminderEnabled: formData.get("studyReminderEnabled") === "on",
    studyReminderHour: field(formData, "studyReminderHour"),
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

export async function changePasswordAction(formData: FormData): Promise<void> {
  const user = await requireUser("/settings");

  const parsed = changePasswordSchema.safeParse({
    currentPassword: field(formData, "currentPassword"),
    newPassword: field(formData, "newPassword"),
    confirmPassword: field(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "رمز عبور جدید معتبر نیست.";
    redirect(`/settings?passwordError=${encodeURIComponent(message)}#password`);
  }

  let failure: string | null = null;
  try {
    await changeUserPassword({
      userId: user.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
  } catch (error) {
    if (error instanceof PasswordChangeError) {
      failure = error.message;
    } else {
      throw error;
    }
  }

  if (failure) {
    redirect(`/settings?passwordError=${encodeURIComponent(failure)}#password`);
  }

  redirect("/settings?passwordChanged=1#password");
}
