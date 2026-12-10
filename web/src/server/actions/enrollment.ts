"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/guards";

export async function enrollAction(formData: FormData): Promise<void> {
  const user = await requireUser("/courses");
  const courseId = formData.get("courseId");

  if (typeof courseId !== "string" || courseId.length === 0) {
    return;
  }

  const course = await prisma.course.findFirst({
    where: { id: courseId, status: "PUBLISHED" },
    select: { slug: true },
  });

  if (!course) return;

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId } },
    create: { userId: user.id, courseId },
    update: {},
  });

  revalidatePath(`/courses/${course.slug}`);
  redirect(`/courses/${course.slug}`);
}
