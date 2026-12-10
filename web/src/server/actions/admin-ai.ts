"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import {
  AiAdminError,
  restoreAiUser,
  suspendAiUser,
  updateAiSettings,
} from "@/server/services/ai-usage";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function checked(formData: FormData, name: string): boolean {
  return formData.get(name) === "on";
}

function errorRedirect(error: unknown): never {
  const message =
    error instanceof AiAdminError
      ? error.message
      : "عملیات انجام نشد. دوباره تلاش کن.";
  redirect(`/admin/ai-usage?error=${encodeURIComponent(message)}`);
}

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
    errorRedirect(error);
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
    errorRedirect(error);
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
    errorRedirect(error);
  }

  redirect("/admin/ai-usage?ok=settings");
}
