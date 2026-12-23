"use server";

import { redirect } from "next/navigation";
import { field } from "@/server/actions/shared";
import { disableStudyReminderByToken } from "@/server/services/study-reminders";

export async function unsubscribeStudyReminderAction(
  formData: FormData,
): Promise<void> {
  const disabled = await disableStudyReminderByToken(field(formData, "token"));
  if (!disabled) redirect("/reminders/unsubscribe?invalid=1");
  redirect("/reminders/unsubscribe?done=1");
}
