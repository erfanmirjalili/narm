import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { formatFaNumber } from "@/domain/format";
import { displayName, listAcceptedFriends } from "@/server/db/friends";
import {
  STUDY_PACT_TARGET,
  isValidPactTarget,
  pactProgress,
  studyPactPair,
  studyPactWeek,
  type PactProgress,
} from "@/domain/social/study-pact";

export class StudyPactError extends Error {
  constructor(
    readonly code: "invalid" | "not_found" | "forbidden" | "conflict",
    message: string,
  ) {
    super(message);
    this.name = "StudyPactError";
  }
}

export type StudyPactRecord = {
  id: string;
  pairKey: string;
  weekKey: string;
  targetLessons: number;
  accepted: boolean;
  acceptedAt: Date | null;
};

type StudyPactRow = {
  id: string;
  pairKey: string;
  weekKey: string;
  requesterId: string;
  responderId: string;
  targetLessons: number;
  acceptedAt: Date | null;
};

const PACT_SELECT = {
  id: true,
  pairKey: true,
  weekKey: true,
  requesterId: true,
  responderId: true,
  targetLessons: true,
  acceptedAt: true,
} as const;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function toRecord(row: StudyPactRow): StudyPactRecord {
  return {
    id: row.id,
    pairKey: row.pairKey,
    weekKey: row.weekKey,
    targetLessons: row.targetLessons,
    accepted: row.acceptedAt !== null,
    acceptedAt: row.acceptedAt,
  };
}

async function assertAcceptedFriend(
  actorId: string,
  friendId: string,
): Promise<{ pairKey: string; requesterId: string; responderId: string }> {
  const pair = studyPactPair(actorId, friendId);
  if (!pair) {
    throw new StudyPactError("invalid", "عهد مطالعه باید با یک دوست دیگر باشد.");
  }
  const friendship = await prisma.friendship.findUnique({
    where: { pairKey: pair.pairKey },
    select: { status: true, requesterId: true, addresseeId: true },
  });
  const participant =
    friendship &&
    ((friendship.requesterId === actorId && friendship.addresseeId === friendId) ||
      (friendship.requesterId === friendId && friendship.addresseeId === actorId));
  if (!friendship || friendship.status !== "ACCEPTED" || !participant) {
    throw new StudyPactError(
      "forbidden",
      "فقط با دوستان تأییدشده می‌توانی عهد مطالعه ببندی.",
    );
  }
  return pair;
}

export type SetStudyPactOutcome = {
  outcome: "created" | "updated" | "unchanged";
  pact: StudyPactRecord;
};

/**
 * Offers or updates the pair's pact for the current week. Changing the target
 * resets the acceptance flag so the friend confirms the new number.
 */
export async function setStudyPact(
  actorId: string,
  friendId: string,
  target: number,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<SetStudyPactOutcome> {
  if (!isValidPactTarget(target)) {
    throw new StudyPactError(
      "invalid",
      `هدف عهد باید بین ${formatFaNumber(STUDY_PACT_TARGET.min)} تا ${formatFaNumber(STUDY_PACT_TARGET.max)} درس باشد.`,
    );
  }

  const pair = await assertAcceptedFriend(actorId, friendId);
  const weekKey = studyPactWeek(now, timeZone).startDay;
  let existing = await prisma.studyPact.findUnique({
    where: { pairKey_weekKey: { pairKey: pair.pairKey, weekKey } },
    select: PACT_SELECT,
  });

  if (!existing) {
    try {
      const created = await prisma.studyPact.create({
        data: {
          pairKey: pair.pairKey,
          weekKey,
          requesterId: pair.requesterId,
          responderId: pair.responderId,
          targetLessons: target,
        },
        select: PACT_SELECT,
      });
      return { outcome: "created", pact: toRecord(created) };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Another request created the same pair/week between our read and
      // insert. Re-read it and apply the same update/unchanged rules.
      existing = await prisma.studyPact.findUnique({
        where: { pairKey_weekKey: { pairKey: pair.pairKey, weekKey } },
        select: PACT_SELECT,
      });
      if (!existing) throw error;
    }
  }

  if (existing.targetLessons === target) {
    return { outcome: "unchanged", pact: toRecord(existing) };
  }

  const updated = await prisma.studyPact.update({
    where: { id: existing.id },
    data: { targetLessons: target, acceptedAt: null },
    select: PACT_SELECT,
  });
  return { outcome: "updated", pact: toRecord(updated) };
}

export async function acceptStudyPact(
  actorId: string,
  pactId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<{ duplicate: boolean; pact: StudyPactRecord }> {
  const id = pactId.trim();
  if (id.length === 0 || id.length > 64) {
    throw new StudyPactError("invalid", "عهد مطالعه انتخاب‌شده معتبر نیست.");
  }

  const pact = await prisma.studyPact.findUnique({
    where: { id },
    select: {
      id: true,
      pairKey: true,
      weekKey: true,
      requesterId: true,
      responderId: true,
      targetLessons: true,
      acceptedAt: true,
    },
  });
  if (!pact) {
    throw new StudyPactError("not_found", "این عهد مطالعه پیدا نشد.");
  }
  if (pact.requesterId !== actorId && pact.responderId !== actorId) {
    throw new StudyPactError("forbidden", "این عهد مطالعه متعلق به تو نیست.");
  }
  if (pact.acceptedAt) {
    return { duplicate: true, pact: toRecord(pact) };
  }
  // Only the friend who was invited (the responder) can confirm the pact.
  if (pact.responderId !== actorId) {
    throw new StudyPactError(
      "forbidden",
      "فقط دوستی که این عهد به او پیشنهاد شده می‌تواند آن را بپذیرد.",
    );
  }

  const weekKey = studyPactWeek(now, timeZone).startDay;
  if (pact.weekKey !== weekKey) {
    throw new StudyPactError("conflict", "این عهد مربوط به هفتهٔ گذشته است.");
  }

  // The friendship may have been removed after the pact was offered.
  await assertAcceptedFriend(actorId, pact.requesterId);

  const claimed = await prisma.studyPact.updateMany({
    where: { id: pact.id, acceptedAt: null },
    data: { acceptedAt: now },
  });
  if (claimed.count === 0) {
    const current = await prisma.studyPact.findUnique({
      where: { id: pact.id },
      select: PACT_SELECT,
    });
    if (!current) {
      throw new StudyPactError("not_found", "این عهد مطالعه پیدا نشد.");
    }
    return { duplicate: true, pact: toRecord(current) };
  }

  const updated = await prisma.studyPact.findUniqueOrThrow({
    where: { id: pact.id },
    select: PACT_SELECT,
  });
  return { duplicate: false, pact: toRecord(updated) };
}

export type StudyPactFriendEntry = {
  friend: { id: string; name: string };
  pact: StudyPactRecord | null;
  /** True when the viewer is the chosen responder and can accept the pact. */
  canAccept: boolean;
  /** Viewer's side of the pair (sorted keys always put requester first). */
  role: "requester" | "responder";
  /** Progress for the viewer; null while the pact is still pending. */
  mine: (PactProgress & { label: string }) | null;
  /** Progress for the friend; null while the pact is still pending. */
  theirs: (PactProgress & { label: string }) | null;
};

export type StudyPactOverview = {
  weekKey: string;
  weekStart: Date;
  weekEnd: Date;
  entries: StudyPactFriendEntry[];
};

/**
 * Current-week pacts for the viewer and their accepted friends. Progress is
 * derived from distinct completed lessons in the Saturday-based week used by
 * `studyPactWeek`; pacts never change XP, streaks or access.
 */
export async function getStudyPactOverview(
  actorId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<StudyPactOverview> {
  const week = studyPactWeek(now, timeZone);
  const weekKey = week.startDay;
  const friends = await listAcceptedFriends(actorId);
  const pairs = friends
    .map((friendship) => {
      const friend = friendship.other;
      return { friend, pair: studyPactPair(actorId, friend.id) };
    })
    .filter(
      (
        item,
      ): item is {
        friend: (typeof friends)[number]["other"];
        pair: { pairKey: string; requesterId: string; responderId: string };
      } => item.pair !== null,
    );
  const pairKeys = pairs.map((item) => item.pair.pairKey);
  const userIds = [actorId, ...friends.map((friendship) => friendship.other.id)];

  const [pacts, completed] = await Promise.all([
    pairKeys.length === 0
      ? Promise.resolve([])
      : prisma.studyPact.findMany({
          where: { weekKey, pairKey: { in: pairKeys } },
          select: {
            id: true,
            pairKey: true,
            weekKey: true,
            requesterId: true,
            responderId: true,
            targetLessons: true,
            acceptedAt: true,
          },
        }),
    prisma.lessonAttempt.findMany({
      where: {
        userId: { in: userIds },
        completedAt: { gte: week.start, lt: week.end },
      },
      distinct: ["userId", "lessonId"],
      select: { userId: true },
    }),
  ]);

  const completedByUser = new Map<string, number>();
  for (const row of completed) {
    completedByUser.set(row.userId, (completedByUser.get(row.userId) ?? 0) + 1);
  }
  const pactByPair = new Map(pacts.map((pact) => [pact.pairKey, pact]));

  const entries: StudyPactFriendEntry[] = pairs.map(({ friend, pair }) => {
    const pact = pactByPair.get(pair.pairKey) ?? null;
    const role: "requester" | "responder" =
      pair.requesterId === actorId ? "requester" : "responder";
    if (!pact || !pact.acceptedAt) {
      return {
        friend: { id: friend.id, name: displayName(friend) },
        pact: pact ? toRecord(pact) : null,
        canAccept: Boolean(pact && !pact.acceptedAt && role === "responder"),
        role,
        mine: null,
        theirs: null,
      };
    }
    const mineProgress = pactProgress(
      completedByUser.get(actorId) ?? 0,
      pact.targetLessons,
    );
    const theirsProgress = pactProgress(
      completedByUser.get(friend.id) ?? 0,
      pact.targetLessons,
    );
    return {
      friend: { id: friend.id, name: displayName(friend) },
      pact: toRecord(pact),
      canAccept: false,
      role,
      mine: { ...mineProgress, label: pactProgressLabelSafe(mineProgress) },
      theirs: { ...theirsProgress, label: pactProgressLabelSafe(theirsProgress) },
    };
  });

  return {
    weekKey,
    weekStart: week.start,
    weekEnd: week.end,
    entries,
  };
}

function pactProgressLabelSafe(progress: PactProgress): string {
  return progress.reached
    ? `${formatFaNumber(progress.completed)} درس کامل شد؛ به عهد رسید`
    : `${formatFaNumber(progress.completed)} از ${formatFaNumber(progress.target)} درس`;
}
