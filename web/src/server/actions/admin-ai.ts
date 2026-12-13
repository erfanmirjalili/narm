"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import { checked, field, redirectActionError } from "@/server/actions/shared";
import {
  AiAdminError,
  restoreAiUser,
  suspendAiUser,
  updateAiSettings,
} from "@/server/services/ai-usage";

export async function suspendAiUserAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/ai-usage");

  try {
    await suspendAiUser(
      { id: user.id, role: user.role },
      {
        userId: field(formData, "userId"),
        reason: field(formData, "reason"),
      },
    );
  } catch (error) {
    redirectActionError("/admin/ai-usage", AiAdminError, error);
  }

  redirect("/admin/ai-usage?ok=suspended");
}

export async function restoreAiUserAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/ai-usage");

  try {
    await restoreAiUser(
      { id: user.id, role: user.role },
      field(formData, "userId"),
    );
  } catch (error) {
    redirectActionError("/admin/ai-usage", AiAdminError, error);
  }

  redirect("/admin/ai-usage?ok=restored");
}

export async function updateAiSettingsAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/ai-usage");

  try {
    await updateAiSettings(
      { id: user.id, role: user.role },
      {
        requestsPerMinute: field(formData, "requestsPerMinute"),
        dailyTokenBudget: field(formData, "dailyTokenBudget"),
        tutorEnabled: checked(formData, "tutorEnabled"),
        feedbackEnabled: checked(formData, "feedbackEnabled"),
      },
    );
  } catch (error) {
    redirectActionError("/admin/ai-usage", AiAdminError, error);
  }

  redirect("/admin/ai-usage?ok=settings");
}
