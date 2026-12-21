import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Sprint 6 MVP through the real UI:
 * - closed mistake cases (wrong cause stays put, delayed verification, exact XP)
 * - the daily pet misconception (frozen assignment, one answer, no XP)
 * - conceptual feedback in the quiz result with a direct case link
 * - the «امروز برای تو» dashboard hierarchy and three-card cap
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "playwright-1405";

type LessonWithQuestions = Awaited<ReturnType<typeof loadLesson>>;
type QuestionWithOptions = LessonWithQuestions["questions"][number];

async function loadLesson() {
  return prisma.lesson.findFirstOrThrow({
    where: {
      slug: "scalability",
      course: { slug: "system-design-basics" },
    },
    include: {
      questions: {
        orderBy: [{ variant: "asc" }, { order: "asc" }],
        include: { options: { orderBy: { order: "asc" } } },
      },
    },
  });
}

async function register(page: Page, email: string, name = "یادگیرندهٔ آزمایشی") {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill(name);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByLabel("تکرار رمز عبور").fill(password);
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);
}

function correctOption(question: QuestionWithOptions) {
  const option = question.options.find((item) => item.isCorrect);
  if (!option) throw new Error(`question ${question.id} has no correct option`);
  return option;
}

function wrongOption(question: QuestionWithOptions) {
  const option = question.options.find((item) => !item.isCorrect);
  if (!option) throw new Error(`question ${question.id} has no wrong option`);
  return option;
}

function localParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    dateKey: `${pick("year")}-${pick("month")}-${pick("day")}`,
    hour: pick("hour"),
    minute: pick("minute"),
  };
}

function daysBetweenKeys(fromKey: string, toKey: string): number {
  const from = new Date(`${fromKey}T00:00:00.000Z`).getTime();
  const to = new Date(`${toKey}T00:00:00.000Z`).getTime();
  return Math.round((to - from) / (24 * 60 * 60 * 1000));
}

function localDayMarker(date: Date, timeZone: string): Date {
  const { dateKey } = localParts(date, timeZone);
  return new Date(`${dateKey}T00:00:00.000Z`);
}

async function chooseCaseOption(
  page: Page,
  pick: (text: string) => boolean,
): Promise<string> {
  const panel = page.getByTestId("case-panel");
  const labels = panel.locator("form fieldset label");
  await expect(labels.first()).toBeVisible();
  const count = await labels.count();
  for (let index = 0; index < count; index += 1) {
    const text = (await labels.nth(index).innerText()).trim();
    if (pick(text)) {
      await labels.nth(index).locator('input[type="radio"]').check();
      return text;
    }
  }
  throw new Error("no matching case option found");
}

async function stageQuestionFromLegend(
  page: Page,
  lesson: LessonWithQuestions,
  originalId: string,
): Promise<QuestionWithOptions> {
  const legend = (await page.getByTestId("case-panel").locator("form legend").innerText()).trim();
  const found = lesson.questions.find(
    (question) =>
      question.id !== originalId &&
      question.type !== "SHORT_TEXT" &&
      question.type !== "FILL_BLANK" &&
      question.options.length >= 2 &&
      legend.includes(question.prompt),
  );
  if (!found) {
    throw new Error(`could not identify stage question from legend: ${legend}`);
  }
  return found;
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("closed case lifecycle: wrong cause stays, waiting is enforced, closure pays 12 XP once", async ({
  page,
}) => {
  const email = `e2e-case-${suffix}@narm.test`;
  await register(page, email, "پرونده‌دار");

  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true, timeZone: true },
  });
  const lesson = await loadLesson();
  const q1 = lesson.questions.find(
    (question) => question.variant === 1 && question.order === 1,
  );
  if (!q1) throw new Error("seeded scalability q1 not found");

  await prisma.lessonAttempt.create({
    data: {
      userId: user.id,
      lessonId: lesson.id,
      score: 0,
      maxScore: 1,
      variant: 1,
      completedAt: new Date(),
      createdAt: new Date(),
      answers: {
        create: [
          {
            questionId: q1.id,
            optionId: wrongOption(q1).id,
            isCorrect: false,
          },
        ],
      },
    },
  });

  await page.goto(`/cases?question=${encodeURIComponent(q1.id)}&create=1`);
  await expect(
    page
      .locator("aside")
      .filter({ hasText: "اشتباه انتخاب‌شده از کوییز آمادهٔ پرونده شدن است:" }),
  ).toBeVisible();
  await expect(page.getByTestId(`case-candidate-${q1.id}`)).toBeVisible();
  await page.getByTestId(`case-create-${q1.id}`).click();
  await expect(page).toHaveURL(/\/cases\?case=/);
  await expect(page.getByTestId("case-panel")).toContainText("نیاز به علت");

  const caseRow = await prisma.caseFile.findFirstOrThrow({
    where: { userId: user.id, questionId: q1.id },
  });

  const causeCorrect =
    q1.misconception ?? q1.explanation ?? correctOption(q1).text;

  // A wrong cause must not advance the case.
  await chooseCaseOption(page, (text) => text !== causeCorrect);
  await page.getByTestId("case-submit").click();
  await expect(page.getByTestId("case-outcome")).toContainText(
    "این علت درست نبود و پرونده در مرحلهٔ علت ماند",
  );
  await expect(page.getByTestId("case-panel")).toContainText("نیاز به علت");
  expect(
    (
      await prisma.caseFile.findUniqueOrThrow({
        where: { id: caseRow.id },
        select: { status: true },
      })
    ).status,
  ).toBe("CAUSE");

  // The correct cause advances to correction.
  await chooseCaseOption(page, (text) => text === causeCorrect);
  await page.getByTestId("case-submit").click();
  await expect(page.getByTestId("case-outcome")).toContainText(
    "درست بود؛ پرونده به مرحلهٔ اصلاح رفت",
  );
  await expect(page.getByTestId("case-panel")).toContainText("مرحلهٔ اصلاح:");
  await expect(page.getByTestId("case-panel")).toContainText("نیاز به اصلاح");

  const correctionQuestion = await stageQuestionFromLegend(page, lesson, q1.id);
  await chooseCaseOption(
    page,
    (text) => text === correctOption(correctionQuestion).text,
  );
  await page.getByTestId("case-submit").click();
  await expect(page.getByTestId("case-outcome")).toContainText(
    "در انتظار تأیید می‌ماند",
  );
  await expect(page.getByTestId("case-panel")).toContainText(
    "در انتظار تأیید با فاصله",
  );
  await expect(page.getByTestId("case-submit")).toHaveCount(0);

  const waiting = await prisma.caseFile.findUniqueOrThrow({
    where: { id: caseRow.id },
    select: { status: true, dueAt: true },
  });
  expect(waiting.status).toBe("WAITING");
  expect(waiting.dueAt).not.toBeNull();
  const due = waiting.dueAt!;
  const dueLocal = localParts(due, user.timeZone);
  const todayLocal = localParts(new Date(), user.timeZone);
  expect(dueLocal.hour).toBe("00");
  expect(dueLocal.minute).toBe("00");
  expect(daysBetweenKeys(todayLocal.dateKey, dueLocal.dateKey)).toBe(2);

  // Early verification is rejected by the server, not only hidden by the UI.
  const early = await page.request.post(`/api/cases/${caseRow.id}/step`, {
    data: {
      stage: "VERIFICATION",
      requestId: `early-${suffix}`,
      optionId: correctOption(q1).id,
    },
  });
  expect(early.status()).toBe(400);
  expect((await early.json()).error).toContain("هنوز نرسیده");

  // Make the case due, then complete the verification step.
  await prisma.caseFile.update({
    where: { id: caseRow.id },
    data: { dueAt: new Date(Date.now() - 60_000) },
  });
  await page.reload();
  await expect(page.getByTestId("case-panel")).toContainText("آمادهٔ تأیید");
  await expect(page.getByTestId("case-panel")).toContainText(
    "مرحلهٔ تأیید با فاصله:",
  );
  await expect(page.getByTestId("case-panel")).toContainText(
    "سؤال تازه از همان درس (انتقال مفهوم)",
  );

  const verificationQuestion = await stageQuestionFromLegend(page, lesson, q1.id);
  await chooseCaseOption(
    page,
    (text) => text === correctOption(verificationQuestion).text,
  );
  await page.getByTestId("case-submit").click();
  await expect(page.getByTestId("case-outcome")).toContainText(
    "تأیید با فاصله درست بود؛ پرونده بسته شد",
  );
  await expect(page.getByTestId("case-reward")).toContainText("12 XP");
  await expect(page.getByTestId("case-reward")).toContainText("گرفتی");
  await expect(page.getByTestId("case-panel")).toContainText("پرونده بسته شد");
  await expect(page.getByTestId("case-mastery")).toContainText(
    "شاهد ثبت‌شده",
  );
  await expect(page.getByTestId("case-mastery")).toContainText("اثری ندارد");

  const closed = await prisma.caseFile.findUniqueOrThrow({
    where: { id: caseRow.id },
    include: { rewardClaim: true, answers: true },
  });
  expect(closed.status).toBe("CLOSED");
  expect(closed.dueAt).toBeNull();
  expect(closed.closedAt).not.toBeNull();
  expect(closed.paidXp).toBe(12);
  expect(closed.rewardClaim?.rawXp).toBe(12);
  expect(closed.rewardClaim?.paidXp).toBe(12);
  expect(closed.answers).toHaveLength(4);

  const xpEvent = await prisma.xpEvent.findUnique({
    where: {
      userId_reason_sourceId: {
        userId: user.id,
        reason: "case_closed",
        sourceId: q1.id,
      },
    },
  });
  expect(xpEvent?.amount).toBe(12);

  const evidence = await prisma.learningEvidence.findMany({
    where: { userId: user.id, lessonId: lesson.id },
  });
  expect(evidence).toHaveLength(4);
  expect(evidence.filter((row) => row.source === "CASE_CAUSE")).toHaveLength(2);
  expect(
    evidence.filter((row) => row.source === "CASE_CORRECTION"),
  ).toHaveLength(1);
  const verificationRows = evidence.filter(
    (row) => row.source === "CASE_VERIFICATION",
  );
  expect(verificationRows).toHaveLength(1);
  expect(verificationRows[0]?.verificationKind).toBe("TRANSFER");
  expect(verificationRows[0]?.kind).toBe("DELAYED");

  const updatedUser = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { xp: true },
  });
  expect(updatedUser.xp).toBe(12);

  // The same mistake can be seen for a new case, but its lifetime reward is
  // already consumed and the UI says so instead of promising XP again.
  await page.goto(`/cases?question=${encodeURIComponent(q1.id)}`);
  const candidate = page.getByTestId(`case-candidate-${q1.id}`);
  await expect(candidate).toContainText("قبلاً دریافت شده");
  await expect(candidate).toContainText("بدون XP");
});

test("daily pet misconception is frozen, answerable once and never changes XP", async ({
  page,
}) => {
  const email = `e2e-pet-mistake-${suffix}@narm.test`;
  await register(page, email, "پت‌شناس");

  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true, timeZone: true },
  });

  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "امروز برای تو" }),
  ).toBeVisible();
  const today = page.getByTestId("today-for-you");
  await expect(today.getByTestId("today-case-card")).toHaveAttribute(
    "data-priority",
    "empty",
  );
  await expect(today.getByTestId("today-pet-card")).toBeVisible();
  await expect(today.getByTestId("today-rhythm-card")).toBeVisible();
  await expect(today.locator("div.grid").first().locator(":scope > div")).toHaveCount(3);
  await expect(page.getByTestId("next-step")).toBeVisible();
  await expect(page.getByText("عادت روزانه", { exact: true })).toBeVisible();

  const dayMarker = localDayMarker(new Date(), user.timeZone);
  const dayRow = await prisma.petMistakeDay.findUniqueOrThrow({
    where: { userId_day: { userId: user.id, day: dayMarker } },
    include: {
      mistake: {
        include: { options: { orderBy: { order: "asc" } } },
      },
    },
  });
  const correct = dayRow.mistake.options.find((option) => option.isCorrect);
  const wrong = dayRow.mistake.options.find((option) => !option.isCorrect);
  if (!correct || !wrong) throw new Error("pet mistake needs two options");

  // A mid-day weak-lesson change must not replace the frozen assignment.
  const otherLesson = await prisma.lesson.findFirstOrThrow({
    where: { slug: "load-balancing" },
    include: {
      questions: {
        where: { variant: 1 },
        orderBy: { order: "asc" },
        include: { options: true },
      },
    },
  });
  const otherQuestion = otherLesson.questions[0]!;
  await prisma.lessonAttempt.create({
    data: {
      userId: user.id,
      lessonId: otherLesson.id,
      score: 0,
      maxScore: 3,
      variant: 1,
      completedAt: new Date(),
      createdAt: new Date(),
      answers: {
        create: [1, 2, 3].map(() => ({
          questionId: otherQuestion.id,
          optionId: wrongOption(otherQuestion).id,
          isCorrect: false,
        })),
      },
    },
  });

  await page.goto("/pet");
  const card = page.getByTestId("pet-mistake-card");
  await expect(card).toBeVisible();
  await expect(card).toContainText(dayRow.mistake.claim);
  await expect(card).toContainText(dayRow.mistake.prompt);

  await card.locator(`input[type="radio"][value="${correct.id}"]`).check();
  await page.getByTestId("pet-mistake-submit").click();
  await expect(card).toContainText(
    "درست تشخیص دادی؛ پت امروز اشتباه می‌کرد!",
  );
  await expect(card.getByRole("link", { name: /مرور درس مرتبط/ })).toBeVisible();
  await expect(page.getByTestId("pet-mistake-submit")).toHaveCount(0);

  const answered = await prisma.petMistakeDay.findUniqueOrThrow({
    where: { id: dayRow.id },
    select: { selectedOptionId: true, isCorrect: true, answeredAt: true },
  });
  expect(answered.selectedOptionId).toBe(correct.id);
  expect(answered.isCorrect).toBe(true);
  expect(answered.answeredAt).not.toBeNull();

  const evidence = await prisma.learningEvidence.findFirstOrThrow({
    where: { userId: user.id, source: "PET_MISTAKE" },
  });
  expect(evidence.eventKey).toBe(
    `pet:${user.id}:${localParts(new Date(), user.timeZone).dateKey}`,
  );
  expect(evidence.isCorrect).toBe(true);
  expect(evidence.kind).toBe("DIAGNOSE");
  expect(evidence.lessonId).toBe(dayRow.mistake.lessonId);
  expect(await prisma.xpEvent.count({ where: { userId: user.id } })).toBe(0);
  const after = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { xp: true, currentStreak: true },
  });
  expect(after.xp).toBe(0);
  expect(after.currentStreak).toBe(0);

  // Reload keeps the answered card and a direct second answer is refused.
  await page.reload();
  await expect(page.getByTestId("pet-mistake-card")).toContainText(
    "درست تشخیص دادی؛ پت امروز اشتباه می‌کرد!",
  );
  await expect(page.getByTestId("pet-mistake-submit")).toHaveCount(0);
  const second = await page.request.post("/api/pet/mistake", {
    data: { mistakeId: dayRow.mistakeId, optionId: wrong.id },
  });
  expect(second.status()).toBe(409);

  await page.goto("/dashboard");
  await expect(page.getByTestId("today-pet-card")).toContainText(
    "پاسخ امروزت را داده‌ای",
  );
  await expect(
    page
      .getByTestId("today-pet-card")
      .getByRole("link", { name: /دیدن پاسخ امروز/ }),
  ).toBeVisible();
});

test("quiz conceptual feedback shows takeaways, misconceptions and a direct case link", async ({
  page,
}) => {
  const email = `e2e-concept-${suffix}@narm.test`;
  await register(page, email, "مفهوم‌شناس");

  const lesson = await loadLesson();
  const first = lesson.questions.find(
    (question) => question.variant === 1 && question.order === 1,
  );
  const second = lesson.questions.find(
    (question) => question.variant === 1 && question.order === 2,
  );
  if (!first || !second) throw new Error("seeded variant 1 questions missing");
  expect(first.takeaway).toBeTruthy();
  expect(first.misconception).toBeTruthy();
  expect(second.takeaway).toBeTruthy();
  expect(second.misconception).toBeTruthy();

  await page.goto("/courses/system-design-basics/lessons/scalability");
  await expect(
    page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" }),
  ).toBeVisible();

  // Answer the first question correctly and the second one incorrectly.
  await page
    .locator(`input[type="radio"][value="${correctOption(first).id}"]`)
    .check();
  await page
    .locator(`input[type="radio"][value="${wrongOption(second).id}"]`)
    .check();
  // The variant also contains fill-in-the-blank and short-answer questions;
  // the server only commits an attempt when every question is answered.
  const blocks = page.locator("fieldset");
  const blockCount = await blocks.count();
  for (let index = 2; index < blockCount; index += 1) {
    const block = blocks.nth(index);
    if ((await block.locator("textarea").count()) > 0) {
      await block.locator("textarea").first().fill("پاسخ آزمایشی");
    } else {
      await block.locator('input[type="text"]').first().fill("پاسخ آزمایشی");
    }
  }
  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();

  await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
  await expect(page.getByText(/XP گرفتی/)).toBeVisible();

  const feedback = page.getByTestId("concept-feedback");
  await expect(feedback).toHaveCount(4);
  const firstFeedback = feedback.nth(0);
  const secondFeedback = feedback.nth(1);
  for (const block of [firstFeedback, secondFeedback]) {
    await expect(block).toContainText("برداشت کلیدی");
    await expect(block).toContainText("اشتباه رایج");
    await expect(block).toContainText("الان می‌توانی…");
  }
  await expect(firstFeedback).toContainText(first.takeaway!);
  await expect(firstFeedback).toContainText(first.misconception!);
  await expect(secondFeedback).toContainText(second.takeaway!);
  await expect(secondFeedback).toContainText(second.misconception!);

  // Fill-in-the-blank and short-answer mistakes explain the concept but never
  // offer a closed case file; only objective choice questions are eligible.
  for (const index of [2, 3] as const) {
    const textFeedback = feedback.nth(index);
    await expect(textFeedback).toContainText("برداشت کلیدی");
    await expect(
      textFeedback.getByRole("link", { name: /ساختن پرونده برای این اشتباه/ }),
    ).toHaveCount(0);
  }

  const perQuestionLink = secondFeedback.getByRole("link", {
    name: /ساختن پرونده برای این اشتباه/,
  });
  await expect(perQuestionLink).toHaveAttribute(
    "href",
    `/cases?question=${encodeURIComponent(second.id)}&create=1`,
  );

  const summary = page.getByTestId("concept-next");
  await expect(summary).toContainText("الان می‌توانی…");
  const summaryLink = summary.getByRole("link", {
    name: /ساختن پرونده برای این اشتباه/,
  });
  await expect(summaryLink).toHaveAttribute(
    "href",
    `/cases?question=${encodeURIComponent(second.id)}&create=1`,
  );

  await summaryLink.click();
  await expect(page).toHaveURL(
    new RegExp(`/cases\\?question=${encodeURIComponent(second.id)}&create=1`),
  );
  await expect(
    page
      .locator("aside")
      .filter({ hasText: "اشتباه انتخاب‌شده از کوییز آمادهٔ پرونده شدن است:" }),
  ).toBeVisible();
  await expect(page.getByTestId(`case-candidate-${second.id}`)).toBeVisible();
});

test("dashboard «امروز برای تو» aggregates one case card with ready > correction > cause > waiting", async ({
  page,
}) => {
  const email = `e2e-today-${suffix}@narm.test`;
  await register(page, email, "برنامه‌ریز");

  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true },
  });
  const lesson = await loadLesson();
  const questions = lesson.questions
    .filter(
      (question) =>
        question.type === "SINGLE_CHOICE" || question.type === "TRUE_FALSE",
    )
    .slice(0, 3);
  if (questions.length < 3) throw new Error("need three seeded choice questions");

  const card = page.getByTestId("today-case-card");
  const expectPriority = async (priority: string) => {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "امروز برای تو" }),
    ).toBeVisible();
    await expect(page.getByTestId("today-case-card")).toHaveAttribute(
      "data-priority",
      priority,
    );
    await expect(
      page
        .getByTestId("today-for-you")
        .locator("div.grid")
        .first()
        .locator(":scope > div"),
    ).toHaveCount(3);
    await expect(page.getByTestId("today-case-card")).toHaveCount(1);
    await expect(page.getByTestId("today-pet-card")).toBeVisible();
    await expect(page.getByTestId("today-rhythm-card")).toBeVisible();
    await expect(page.getByTestId("next-step")).toBeVisible();
  };

  await expectPriority("empty");
  await expect(card).toContainText("هنوز پروندهٔ فعالی نداری");

  const createCaseRow = async (
    question: QuestionWithOptions,
    status: "CAUSE" | "CORRECTION" | "WAITING",
    dueAt: Date | null,
  ) =>
    prisma.caseFile.create({
      data: {
        userId: user.id,
        lessonId: lesson.id,
        questionId: question.id,
        status,
        dueAt,
        activeKey: `${user.id}:${question.id}`,
        openedAt: new Date(),
        createdAt: new Date(),
      },
      select: { id: true },
    });

  const waitingFuture = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const firstRow = await createCaseRow(questions[0]!, "WAITING", waitingFuture);
  await expectPriority("waiting");

  await prisma.caseFile.update({
    where: { id: firstRow.id },
    data: { status: "CAUSE", dueAt: null },
  });
  await expectPriority("cause");

  const secondRow = await createCaseRow(questions[1]!, "CORRECTION", null);
  await expectPriority("correction");

  // A waiting case does not outrank correction.
  await prisma.caseFile.update({
    where: { id: firstRow.id },
    data: { status: "WAITING", dueAt: waitingFuture },
  });
  await expectPriority("correction");

  // A due case becomes ready verification and outranks everything else.
  await createCaseRow(questions[2]!, "WAITING", new Date(Date.now() - 60_000));
  await expectPriority("ready");
  await expect(card).toContainText("آمادهٔ تأیید");
  await expect(secondRow.id).toBeTruthy();
});
