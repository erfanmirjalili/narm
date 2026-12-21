"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import { field, redirectActionError } from "@/server/actions/shared";
import {
  addLesson,
  addQuestion,
  approveCourse,
  AuthoringError,
  createCourse,
  rejectCourse,
  submitForReview,
  unpublishCourse,
  updateCourse,
} from "@/server/services/authoring";

function questionOptions(formData: FormData) {
  const type = field(formData, "type");
  const rawOptions = [field(formData, "option1"), field(formData, "option2")]
    .map((text) => text.trim())
    .filter((text) => text.length > 0)
    .map((text) => ({ text }));

  if (type === "TRUE_FALSE") {
    return rawOptions.slice(0, 2);
  }

  return rawOptions;
}

export async function createCourseAction(formData: FormData): Promise<void> {
  const user = await requireRole("TEACHER", "/teacher/courses/new");
  const title = field(formData, "title");
  const slug = field(formData, "slug");
  const description = field(formData, "description");

  let created: { slug: string };
  try {
    created = await createCourse(
      { id: user.id, role: user.role },
      { title, slug, description },
    );
  } catch (error) {
    redirectActionError("/teacher/courses/new", AuthoringError, error);
  }

  redirect(`/teacher/courses/${created.slug}/edit?created=1`);
}

export async function updateCourseAction(formData: FormData): Promise<void> {
  const user = await requireRole("TEACHER");
  const slug = field(formData, "slug");
  const courseId = field(formData, "courseId");

  try {
    await updateCourse({ id: user.id, role: user.role }, courseId, {
      title: field(formData, "title"),
      description: field(formData, "description"),
    });
  } catch (error) {
    redirectActionError(`/teacher/courses/${slug}/edit`, AuthoringError, error);
  }

  redirect(`/teacher/courses/${slug}/edit?ok=metadata`);
}

export async function addLessonAction(formData: FormData): Promise<void> {
  const user = await requireRole("TEACHER");
  const slug = field(formData, "slug");
  const courseId = field(formData, "courseId");

  try {
    await addLesson({ id: user.id, role: user.role }, courseId, {
      title: field(formData, "lessonTitle"),
      slug: field(formData, "lessonSlug"),
      content: field(formData, "content"),
      xpReward: field(formData, "xpReward") || "10",
    });
  } catch (error) {
    redirectActionError(`/teacher/courses/${slug}/edit`, AuthoringError, error);
  }

  redirect(`/teacher/courses/${slug}/edit?ok=lesson`);
}

export async function addQuestionAction(formData: FormData): Promise<void> {
  const user = await requireRole("TEACHER");
  const slug = field(formData, "slug");
  const lessonId = field(formData, "lessonId");
  const type = field(formData, "type");
  const acceptedAnswers = field(formData, "acceptedAnswers")
    .split(/[\n,]/)
    .map((answer) => answer.trim())
    .filter((answer) => answer.length > 0);
  const keyConcepts = field(formData, "keyConcepts")
    .split(/\r?\n/)
    .map((concept) => concept.trim())
    .filter((concept) => concept.length > 0);

  try {
    await addQuestion({ id: user.id, role: user.role }, lessonId, {
      type,
      prompt: field(formData, "prompt"),
      explanation: field(formData, "explanation"),
      options: questionOptions(formData),
      correctIndex: field(formData, "correctIndex") || undefined,
      acceptedAnswers,
      keyConcepts,
    });
  } catch (error) {
    redirectActionError(`/teacher/courses/${slug}/edit`, AuthoringError, error);
  }

  redirect(`/teacher/courses/${slug}/edit?ok=question`);
}

export async function submitCourseAction(formData: FormData): Promise<void> {
  const user = await requireRole("TEACHER");
  const slug = field(formData, "slug");
  const courseId = field(formData, "courseId");

  try {
    await submitForReview({ id: user.id, role: user.role }, courseId);
  } catch (error) {
    redirectActionError(`/teacher/courses/${slug}/edit`, AuthoringError, error);
  }

  redirect(`/teacher/courses/${slug}/edit?ok=submitted`);
}

export async function approveCourseAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/moderation");
  const courseId = field(formData, "courseId");

  try {
    await approveCourse({ id: user.id, role: user.role }, courseId);
  } catch (error) {
    redirectActionError("/admin/moderation", AuthoringError, error);
  }

  redirect("/admin/moderation?ok=approved");
}

export async function rejectCourseAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/moderation");
  const courseId = field(formData, "courseId");

  try {
    await rejectCourse({ id: user.id, role: user.role }, {
      courseId,
      note: field(formData, "note"),
    });
  } catch (error) {
    redirectActionError("/admin/moderation", AuthoringError, error);
  }

  redirect("/admin/moderation?ok=rejected");
}

export async function unpublishCourseAction(formData: FormData): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/moderation");
  const courseId = field(formData, "courseId");

  try {
    await unpublishCourse({ id: user.id, role: user.role }, courseId);
  } catch (error) {
    redirectActionError("/admin/moderation", AuthoringError, error);
  }

  redirect("/admin/moderation?ok=unpublished");
}
