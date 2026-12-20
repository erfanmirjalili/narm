import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { RULES, XP_REASONS } from "@/domain/gamification/rules";
import { getCaseDetail } from "@/server/db/cases";
import { CaseError, createCase, submitCaseStep } from "./cases";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date("2026-12-19T10:00:00.000Z");
const fifteenDaysLater = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);

type TestQuestion = {
  id: string;
  order: number;
  misconception: string;
  correctOptionId: string;
  wrongOptionId: string;
};

describe.skipIf(!hasDatabase)("case files (integration)", () => {
  let courseId = "";
  let lessonId = "";
  const questions: TestQuestion[] = [];
  let oldQuestion: TestQuestion;

  const emails = {
    lifecycle: `case-life-${suffix}@narm.test`,
    cap295: `case-295-${suffix}@narm.test`,
    cap299: `case-299-${suffix}@narm.test`,
    cap300: `case-300-${suffix}@narm.test`,
    concurrent: `case-conc-${suffix}@narm.test`,
  };
  const ids: Record<keyof typeof emails, string> = {
    lifecycle: "",
    cap295: "",
    cap299: "",
    cap300: "",
    concurrent: "",
  };

  let requestCounter = 0;
  function requestId(label: string): string {
    requestCounter += 1;
    return `req-${label}-${requestCounter}-${suffix}`;
  }

  function questionById(id: string): TestQuestion {
    const question =
      questions.find((item) => item.id === id) ??
      (oldQuestion.id === id ? oldQuestion : undefined);
    if (!question) throw new Error(`unknown question ${id}`);
    return question;
  }

  async function addWrongAttempt(
    userId: string,
    questionList: TestQuestion[],
    createdAt = now,
  ) {
    await prisma.lessonAttempt.create({
      data: {
        userId,
        lessonId,
        score: 0,
        maxScore: questionList.length,
        completedAt: createdAt,
        createdAt,
        answers: {
          create: questionList.map((question) => ({
            questionId: question.id,
            optionId: question.wrongOptionId,
            isCorrect: false,
          })),
        },
      },
    });
  }

  async function correctStageAnswer(
    userId: string,
    caseId: string,
    at: Date,
    label = "ok",
  ) {
    const detail = await getCaseDetail(userId, caseId, at);
    const stage = detail?.stage;
    if (!stage) throw new Error("expected an active stage");
    if (stage.stage === "CAUSE") {
      const question = questionById(stage.questionId);
      const correct = stage.options.find(
        (option) => option.text === question.misconception,
      );
      if (!correct?.key) throw new Error("missing correct cause option");
      return submitCaseStep({
        userId,
        caseId,
        now: at,
        payload: {
          stage: "CAUSE",
          requestId: requestId(label),
          selectedKey: correct.key,
        },
      });
    }
    return submitCaseStep({
      userId,
      caseId,
      now: at,
      payload: {
        stage: stage.stage,
        requestId: requestId(label),
        optionId: questionById(stage.questionId).correctOptionId,
      },
    });
  }

  async function createAtCause(userId: string, question: TestQuestion, at: Date) {
    return createCase({ userId, questionId: question.id, now: at });
  }

  async function closeSimpleCase(
    userId: string,
    question: TestQuestion,
    at: Date,
  ) {
    const created = await createAtCause(userId, question, at);
    await correctStageAnswer(userId, created.id, at, "cause");
    await correctStageAnswer(userId, created.id, at, "correction");
    const dueAt = new Date("2026-12-20T20:30:00.000Z");
    const closed = await correctStageAnswer(userId, created.id, dueAt, "verify");
    return { caseId: created.id, outcome: closed.outcome };
  }

  beforeAll(async () => {
    for (const [key, email] of Object.entries(emails) as [
      keyof typeof emails,
      string,
    ][]) {
      const user = await prisma.user.create({
        data: {
          email,
          name: `Case ${key}`,
          timeZone: "Asia/Tehran",
        },
        select: { id: true },
      });
      ids[key] = user.id;
    }

    const course = await prisma.course.create({
      data: {
        slug: `case-test-${suffix}`,
        title: "Case test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    courseId = course.id;
    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        slug: "case-lesson",
        title: "Case lesson",
        content: "# Case",
        order: 1,
      },
      select: { id: true },
    });
    lessonId = lesson.id;

    async function createQuestion(
      order: number,
      prompt: string,
    ): Promise<TestQuestion> {
      const misconception = `اشتباه رایج آزمایشی ${order}`;
      const row = await prisma.question.create({
        data: {
          lessonId,
          variant: 1,
          type: "SINGLE_CHOICE",
          prompt,
          explanation: `توضیح آزمایشی ${order}.`,
          misconception,
          takeaway: `برداشت آزمایشی ${order}.`,
          order,
          options: {
            create: [
              { text: "گزینهٔ درست", isCorrect: true, order: 1 },
              { text: "گزینهٔ نادرست یک", isCorrect: false, order: 2 },
              { text: "گزینهٔ نادرست دو", isCorrect: false, order: 3 },
            ],
          },
        },
        select: {
          id: true,
          options: { select: { id: true, isCorrect: true } },
        },
      });
      return {
        id: row.id,
        order,
        misconception,
        correctOptionId: row.options.find((option) => option.isCorrect)!.id,
        wrongOptionId: row.options.find((option) => !option.isCorrect)!.id,
      };
    }

    for (let index = 1; index <= 5; index += 1) {
      questions.push(await createQuestion(index, `سؤال آزمایشی ${index}؟`));
    }
    oldQuestion = await createQuestion(6, "سؤال قدیمی آزمایشی؟");

    // Eligible recent mistakes per learner.
    await addWrongAttempt(ids.lifecycle, [questions[0]!]);
    await addWrongAttempt(ids.lifecycle, [oldQuestion], fifteenDaysAgo);
    await addWrongAttempt(ids.cap295, [questions[2]!]);
    await addWrongAttempt(ids.cap299, [questions[3]!]);
    await addWrongAttempt(ids.cap300, [questions[4]!]);
    await addWrongAttempt(ids.concurrent, questions);
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.$disconnect();
  });

  it("enforces 14-day eligibility, one active case per question and the feature flag", async () => {
    await expect(
      createCase({ userId: ids.lifecycle, questionId: oldQuestion.id, now }),
    ).rejects.toMatchObject({ code: "invalid" });

    const created = await createAtCause(ids.lifecycle, questions[0]!, now);
    expect(created.effectiveStatus).toBe("CAUSE");
    expect(created.stage?.stage).toBe("CAUSE");
    expect(created.stage?.options).toHaveLength(3);
    expect(created.dueAt).toBeNull();

    await expect(
      createCase({ userId: ids.lifecycle, questionId: questions[0]!.id, now }),
    ).rejects.toMatchObject({ code: "conflict" });

    const previous = process.env.FEATURE_CASE_FILES;
    process.env.FEATURE_CASE_FILES = "0";
    try {
      await expect(
        createCase({ userId: ids.concurrent, questionId: questions[0]!.id, now }),
      ).rejects.toMatchObject({ code: "disabled" });
      await expect(
        submitCaseStep({
          userId: ids.concurrent,
          caseId: created.id,
          now,
          payload: {
            stage: "CAUSE",
            requestId: requestId("disabled"),
            selectedKey: "a",
          },
        }),
      ).rejects.toMatchObject({ code: "disabled" });
    } finally {
      if (previous === undefined) delete process.env.FEATURE_CASE_FILES;
      else process.env.FEATURE_CASE_FILES = previous;
    }
  });

  it("runs the full closed-case lifecycle atomically", async () => {
    const caseId = await prisma.caseFile
      .findFirstOrThrow({
        where: { userId: ids.lifecycle, status: { not: "CLOSED" } },
        select: { id: true },
      })
      .then((row) => row.id);
    const userBefore = await prisma.user.findUniqueOrThrow({
      where: { id: ids.lifecycle },
      select: { xp: true, level: true },
    });
    const caseDetail = await getCaseDetail(ids.lifecycle, caseId, now);
    const causeStage = caseDetail!.stage!;
    const wrongCause = causeStage.options.find(
      (option) => option.text !== questions[0]!.misconception,
    )!;
    const correctCause = causeStage.options.find(
      (option) => option.text === questions[0]!.misconception,
    )!;

    // Wrong cause must not advance and records NONE-help diagnostic evidence.
    const wrongRequest = requestId("wrong-cause");
    const wrongCauseResult = await submitCaseStep({
      userId: ids.lifecycle,
      caseId,
      now,
      payload: { stage: "CAUSE", requestId: wrongRequest, selectedKey: wrongCause.key! },
    });
    expect(wrongCauseResult.duplicate).toBe(false);
    expect(wrongCauseResult.outcome).toMatchObject({
      isCorrect: false,
      status: "CAUSE",
      stage: "CAUSE",
      attempt: 1,
      closed: false,
      dueAt: null,
    });
    expect(wrongCauseResult.outcome.correctText).toBe(
      questions[0]!.misconception,
    );

    // Retrying the same request id replays the stored result with no new rows.
    const retried = await submitCaseStep({
      userId: ids.lifecycle,
      caseId,
      now,
      payload: { stage: "CAUSE", requestId: wrongRequest, selectedKey: wrongCause.key! },
    });
    expect(retried.duplicate).toBe(true);
    expect(retried.outcome).toEqual(wrongCauseResult.outcome);
    expect(
      await prisma.caseFileAnswer.count({ where: { caseId } }),
    ).toBe(1);

    // Reusing the same key for a different selection is rejected.
    await expect(
      submitCaseStep({
        userId: ids.lifecycle,
        caseId,
        now,
        payload: {
          stage: "CAUSE",
          requestId: wrongRequest,
          selectedKey: correctCause.key!,
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    let evidence = await prisma.learningEvidence.findMany({
      where: { userId: ids.lifecycle },
      orderBy: { createdAt: "asc" },
    });
    expect(evidence).toHaveLength(1);
    expect(evidence[0]).toMatchObject({
      source: "CASE_CAUSE",
      kind: "DIAGNOSE",
      isCorrect: false,
      helpLevel: "NONE",
      eventKey: `case:${(await prisma.caseFileAnswer.findFirstOrThrow({ where: { caseId } })).id}`,
    });

    // 15 days later the original mistake is outside the 14-day review window,
    // but the already-created case remains completable.
    const afterWindow = await submitCaseStep({
      userId: ids.lifecycle,
      caseId,
      now: fifteenDaysLater,
      payload: {
        stage: "CAUSE",
        requestId: requestId("right-cause"),
        selectedKey: correctCause.key!,
      },
    });
    expect(afterWindow.outcome).toMatchObject({
      isCorrect: true,
      status: "CORRECTION",
      stage: "CAUSE",
      attempt: 2,
      closed: false,
      dueAt: null,
    });

    // Skipping stages or submitting a stale stage is rejected.
    const wrongStageOption = questionById(questions[1]!.id).wrongOptionId;
    await expect(
      submitCaseStep({
        userId: ids.lifecycle,
        caseId,
        now: fifteenDaysLater,
        payload: {
          stage: "VERIFICATION",
          requestId: requestId("skip"),
          optionId: wrongStageOption,
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      submitCaseStep({
        userId: ids.lifecycle,
        caseId,
        now: fifteenDaysLater,
        payload: {
          stage: "CAUSE",
          requestId: requestId("stale-cause"),
          selectedKey: "a",
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    evidence = await prisma.learningEvidence.findMany({
      where: { userId: ids.lifecycle },
      orderBy: { createdAt: "asc" },
    });
    expect(evidence).toHaveLength(2);
    expect(evidence[1]).toMatchObject({
      source: "CASE_CAUSE",
      kind: "DIAGNOSE",
      isCorrect: true,
      helpLevel: "HINT",
    });

    // Correction prefers another question from the same lesson.
    const correctionDetail = await getCaseDetail(
      ids.lifecycle,
      caseId,
      fifteenDaysLater,
    );
    expect(correctionDetail?.stage?.stage).toBe("CORRECTION");
    expect(correctionDetail?.stage?.questionId).not.toBe(questions[0]!.id);

    const correction = await correctStageAnswer(
      ids.lifecycle,
      caseId,
      fifteenDaysLater,
      "correction-1",
    );
    expect(correction.outcome).toMatchObject({
      stage: "CORRECTION",
      isCorrect: true,
      status: "WAITING",
      closed: false,
      paidXp: 0,
      rawXp: 0,
    });
    // 2027-01-03 13:30 Tehran -> due 2027-01-05 00:00 Tehran = Jan 4 20:30Z.
    expect(correction.outcome.dueAt).toBe("2027-01-04T20:30:00.000Z");
    expect(correction.caseDetail?.dueAt).toBe("2027-01-04T20:30:00.000Z");

    evidence = await prisma.learningEvidence.findMany({
      where: { userId: ids.lifecycle },
      orderBy: { createdAt: "asc" },
    });
    expect(evidence).toHaveLength(3);
    expect(evidence[2]).toMatchObject({
      source: "CASE_CORRECTION",
      kind: "APPLY",
      isCorrect: true,
      helpLevel: "NONE",
    });

    // Verification before dueAt is rejected server-side; stage skips too.
    const dueAt1 = new Date("2027-01-04T20:30:00.000Z");
    await expect(
      submitCaseStep({
        userId: ids.lifecycle,
        caseId,
        now: new Date(dueAt1.getTime() - 1000),
        payload: {
          stage: "VERIFICATION",
          requestId: requestId("early-verify"),
          optionId: questionById(questions[1]!.id).correctOptionId,
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      submitCaseStep({
        userId: ids.lifecycle,
        caseId,
        now: new Date(dueAt1.getTime() - 1000),
        payload: {
          stage: "CORRECTION",
          requestId: requestId("early-correction"),
          optionId: questionById(questions[1]!.id).correctOptionId,
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
    expect(await prisma.caseFileAnswer.count({ where: { caseId } })).toBe(3);

    // Changing the user's timezone later must not move an existing due date.
    await prisma.user.update({
      where: { id: ids.lifecycle },
      data: { timeZone: "America/New_York" },
    });
    const afterTz = await getCaseDetail(ids.lifecycle, caseId, dueAt1);
    expect(afterTz?.dueAt).toBe("2027-01-04T20:30:00.000Z");

    // At dueAt the derived VERIFICATION stage opens with a TRANSFER question.
    const verificationDetail = await getCaseDetail(
      ids.lifecycle,
      caseId,
      dueAt1,
    );
    expect(verificationDetail?.effectiveStatus).toBe("VERIFICATION");
    expect(verificationDetail?.stage?.stage).toBe("VERIFICATION");
    expect(verificationDetail?.stage?.verificationKind).toBe("TRANSFER");
    const verificationQuestionId = verificationDetail!.stage!.questionId;
    expect(verificationQuestionId).not.toBe(questions[0]!.id);

    // Failed verification returns to CORRECTION, records DELAYED evidence and
    // awards nothing.
    const failedVerification = await submitCaseStep({
      userId: ids.lifecycle,
      caseId,
      now: dueAt1,
      payload: {
        stage: "VERIFICATION",
        requestId: requestId("wrong-verify"),
        optionId: questionById(verificationQuestionId).wrongOptionId,
      },
    });
    expect(failedVerification.outcome).toMatchObject({
      stage: "VERIFICATION",
      isCorrect: false,
      status: "CORRECTION",
      closed: false,
      dueAt: null,
      paidXp: 0,
      rawXp: 0,
      verificationKind: "TRANSFER",
    });
    expect(
      await prisma.caseRewardClaim.count({ where: { userId: ids.lifecycle } }),
    ).toBe(0);
    expect(
      await prisma.xpEvent.count({
        where: { userId: ids.lifecycle, reason: XP_REASONS.caseClosed },
      }),
    ).toBe(0);

    // A new correct correction recomputes a fresh two-local-day delay.
    const freshTime = new Date("2027-01-06T10:00:00.000Z");
    const reCorrection = await correctStageAnswer(
      ids.lifecycle,
      caseId,
      freshTime,
      "correction-2",
    );
    expect(reCorrection.outcome.status).toBe("WAITING");
    // The learner is now in America/New_York: Jan 6 05:00 local + 2 local days
    // = Jan 8 00:00 local = 2027-01-08T05:00:00Z. The fresh delay is still
    // later than the previous due date and never moves earlier.
    expect(reCorrection.outcome.dueAt).toBe("2027-01-08T05:00:00.000Z");
    expect(
      (reCorrection.outcome.dueAt ?? "") > "2027-01-04T20:30:00.000Z",
    ).toBe(true);

    // Successful verification, after the fresh due date, closes the case and
    // pays 12 XP exactly once inside the same transaction.
    const closeAt = new Date("2027-01-08T10:00:00.000Z");
    const finalDetail = await getCaseDetail(ids.lifecycle, caseId, closeAt);
    const closeStage = finalDetail!.stage!;
    expect(closeStage.stage).toBe("VERIFICATION");
    expect(closeStage.verificationKind).toBe("TRANSFER");
    const closeRequest = requestId("close");
    const closed = await submitCaseStep({
      userId: ids.lifecycle,
      caseId,
      now: closeAt,
      payload: {
        stage: "VERIFICATION",
        requestId: closeRequest,
        optionId: questionById(closeStage.questionId).correctOptionId,
      },
    });
    expect(closed.outcome).toMatchObject({
      stage: "VERIFICATION",
      isCorrect: true,
      status: "CLOSED",
      closed: true,
      dueAt: null,
      rawXp: 12,
      paidXp: 12,
      capped: false,
      rewardAlreadyClaimed: false,
      verificationKind: "TRANSFER",
    });
    expect(closed.caseDetail?.effectiveStatus).toBe("CLOSED");
    expect(closed.caseDetail?.stage).toBeNull();
    expect(closed.caseDetail?.dueAt).toBeNull();
    expect(closed.caseDetail?.closedAt).toBe(closeAt.toISOString());
    expect(closed.caseDetail?.reward).toMatchObject({
      nominal: 12,
      rawXp: 12,
      paidXp: 12,
      capped: false,
      alreadyClaimed: false,
    });
    expect(closed.caseDetail?.mastery?.evidenceCount).toBeGreaterThan(0);

    const finalEvidence = await prisma.learningEvidence.findMany({
      where: { userId: ids.lifecycle, source: "CASE_VERIFICATION" },
      orderBy: { createdAt: "asc" },
    });
    expect(finalEvidence).toHaveLength(2);
    expect(finalEvidence[0]).toMatchObject({
      kind: "DELAYED",
      isCorrect: false,
      verificationKind: "TRANSFER",
    });
    expect(finalEvidence[1]).toMatchObject({
      kind: "DELAYED",
      isCorrect: true,
      verificationKind: "TRANSFER",
    });
    expect(finalEvidence[1]?.questionId).toBe(closeStage.questionId);

    const claims = await prisma.caseRewardClaim.findMany({
      where: { userId: ids.lifecycle },
    });
    expect(claims).toHaveLength(1);
    expect(claims[0]).toMatchObject({
      questionId: questions[0]!.id,
      caseId,
      rawXp: 12,
      paidXp: 12,
      capped: false,
    });
    const xpEvents = await prisma.xpEvent.findMany({
      where: { userId: ids.lifecycle, reason: XP_REASONS.caseClosed },
    });
    expect(xpEvents).toHaveLength(1);
    expect(xpEvents[0]).toMatchObject({
      amount: 12,
      sourceId: questions[0]!.id,
    });
    const userAfter = await prisma.user.findUniqueOrThrow({
      where: { id: ids.lifecycle },
      select: { xp: true },
    });
    expect(userAfter.xp).toBe(userBefore.xp + 12);

    // Retrying the closing request replays without any second payout/evidence.
    const replay = await submitCaseStep({
      userId: ids.lifecycle,
      caseId,
      now: closeAt,
      payload: {
        stage: "VERIFICATION",
        requestId: closeRequest,
        optionId: questionById(closeStage.questionId).correctOptionId,
      },
    });
    expect(replay.duplicate).toBe(true);
    expect(replay.outcome).toEqual(closed.outcome);
    expect(
      await prisma.caseFileAnswer.count({ where: { caseId } }),
    ).toBe(6);
    expect(
      await prisma.learningEvidence.count({ where: { userId: ids.lifecycle } }),
    ).toBe(6);
    expect(
      await prisma.xpEvent.count({
        where: { userId: ids.lifecycle, reason: XP_REASONS.caseClosed },
      }),
    ).toBe(1);

    // Reopening / new submissions on a closed case are rejected.
    await expect(
      submitCaseStep({
        userId: ids.lifecycle,
        caseId,
        now: closeAt,
        payload: {
          stage: "VERIFICATION",
          requestId: requestId("reopen"),
          optionId: questionById(closeStage.questionId).correctOptionId,
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    // Restore the default test zone for the later scenarios.
    await prisma.user.update({
      where: { id: ids.lifecycle },
      data: { timeZone: "Asia/Tehran" },
    });
  });

  it("never pays a second closing reward for the same question", async () => {
    const repeatNow = new Date("2027-01-09T10:00:00.000Z");
    // The learner misses the same question again later, making a new case legal.
    await addWrongAttempt(ids.lifecycle, [questions[0]!], repeatNow);
    const created = await createAtCause(ids.lifecycle, questions[0]!, repeatNow);
    expect(created.id).not.toBe(
      await prisma.caseRewardClaim
        .findUniqueOrThrow({
          where: {
            userId_questionId: {
              userId: ids.lifecycle,
              questionId: questions[0]!.id,
            },
          },
        })
        .then((claim) => claim.caseId),
    );

    await correctStageAnswer(ids.lifecycle, created.id, repeatNow, "repeat-cause");
    const correction = await correctStageAnswer(
      ids.lifecycle,
      created.id,
      repeatNow,
      "repeat-correction",
    );
    expect(correction.outcome.dueAt).toBe("2027-01-10T20:30:00.000Z");

    const dueAt = new Date("2027-01-10T20:30:00.000Z");
    const closed = await correctStageAnswer(
      ids.lifecycle,
      created.id,
      dueAt,
      "repeat-close",
    );
    expect(closed.outcome).toMatchObject({
      isCorrect: true,
      status: "CLOSED",
      closed: true,
      rawXp: 0,
      paidXp: 0,
      rewardAlreadyClaimed: true,
    });
    expect(closed.caseDetail?.effectiveStatus).toBe("CLOSED");
    expect(closed.caseDetail?.reward).toMatchObject({
      nominal: 12,
      rawXp: 0,
      paidXp: 0,
      alreadyClaimed: true,
    });

    const claims = await prisma.caseRewardClaim.findMany({
      where: { userId: ids.lifecycle },
    });
    expect(claims).toHaveLength(1);
    expect(claims[0]?.caseId).not.toBe(created.id);
    const xpEvents = await prisma.xpEvent.findMany({
      where: { userId: ids.lifecycle, reason: XP_REASONS.caseClosed },
    });
    expect(xpEvents).toHaveLength(1);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.lifecycle },
      select: { xp: true },
    });
    expect(user.xp).toBe(12);
  });

  it("closes and consumes the claim at the 295/299/300 daily cap boundaries", async () => {
    const cases = [
      { key: "cap295" as const, base: 295, paid: 5, question: questions[2]! },
      { key: "cap299" as const, base: 299, paid: 1, question: questions[3]! },
      { key: "cap300" as const, base: 300, paid: 0, question: questions[4]! },
    ];

    for (const scenario of cases) {
      const userId = ids[scenario.key];
      await prisma.user.update({
        where: { id: userId },
        data: { xp: scenario.base },
      });
      const dueAt = new Date("2026-12-20T20:30:00.000Z");
      await prisma.xpEvent.create({
        data: {
          userId,
          amount: scenario.base,
          reason: "test_seed",
          sourceId: `seed-${scenario.key}`,
          // The case closes at dueAt (2026-12-21 00:00 Tehran), so the daily
          // cap must be measured on that local day.
          createdAt: dueAt,
        },
      });
      // Ensure the seeded ledger row is the only one before closing.
      expect(
        await prisma.xpEvent.count({ where: { userId } }),
      ).toBe(1);

      const { caseId, outcome } = await closeSimpleCase(
        userId,
        scenario.question,
        now,
      );
      expect(outcome).toMatchObject({
        status: "CLOSED",
        closed: true,
        isCorrect: true,
        rawXp: 12,
        paidXp: scenario.paid,
        capped: true,
        rewardAlreadyClaimed: false,
      });
      expect(outcome.correctOptionId).toBeTruthy();

      const claim = await prisma.caseRewardClaim.findUniqueOrThrow({
        where: {
          userId_questionId: {
            userId,
            questionId: scenario.question.id,
          },
        },
      });
      expect(claim).toMatchObject({
        caseId,
        rawXp: 12,
        paidXp: scenario.paid,
        capped: true,
      });

      const caseRow = await prisma.caseFile.findUniqueOrThrow({
        where: { id: caseId },
        select: { status: true, paidXp: true, closedAt: true, dueAt: true },
      });
      expect(caseRow.status).toBe("CLOSED");
      expect(caseRow.paidXp).toBe(scenario.paid);
      expect(caseRow.closedAt).not.toBeNull();

      const evidence = await prisma.learningEvidence.findMany({
        where: {
          userId,
          source: "CASE_VERIFICATION",
          kind: "DELAYED",
        },
      });
      expect(evidence).toHaveLength(1);
      expect(evidence[0]?.isCorrect).toBe(true);

      const closedEvents = await prisma.xpEvent.findMany({
        where: { userId, reason: XP_REASONS.caseClosed },
      });
      if (scenario.paid > 0) {
        expect(closedEvents).toHaveLength(1);
        expect(closedEvents[0]?.amount).toBe(scenario.paid);
      } else {
        expect(closedEvents).toHaveLength(0);
      }

      const ledgerTotal = await prisma.xpEvent.aggregate({
        where: { userId },
        _sum: { amount: true },
      });
      expect(ledgerTotal._sum.amount).toBe(RULES.dailyXpCap);

      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { xp: true },
      });
      expect(user.xp).toBe(scenario.base + scenario.paid);

      const detail = await getCaseDetail(userId, caseId, now);
      expect(detail?.reward).toMatchObject({
        nominal: 12,
        rawXp: 12,
        paidXp: scenario.paid,
        capped: true,
        alreadyClaimed: false,
      });
    }
  });

  it("allows at most three active cases under concurrent creation", async () => {
    const results = await Promise.allSettled(
      questions.map((question) =>
        createCase({ userId: ids.concurrent, questionId: question.id, now }),
      ),
    );
    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof createCase>>> =>
        result.status === "fulfilled",
    );
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(fulfilled).toHaveLength(3);
    expect(rejected).toHaveLength(2);
    for (const failure of rejected) {
      expect(failure.reason).toBeInstanceOf(CaseError);
      expect((failure.reason as CaseError).code).toBe("conflict");
    }
    expect(
      await prisma.caseFile.count({
        where: { userId: ids.concurrent, status: { not: "CLOSED" } },
      }),
    ).toBe(3);

    const fourth = questions.find(
      (question) => !fulfilled.some((item) => item.value.question.id === question.id),
    )!;
    await expect(
      createCase({ userId: ids.concurrent, questionId: fourth.id, now }),
    ).rejects.toMatchObject({ code: "conflict" });
  });
});
