import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { auth } from "@/auth";
import {
  WEEKLY_RECAP_CARD_SIZES,
  WeeklyRecapCardImage,
  type WeeklyRecapCardFormat,
} from "@/components/weekly-recap-card-image";
import { PET_SPECIES_META, PET_STAGE_META } from "@/domain/pet";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { firstNameFor } from "@/domain/share/result-share";
import { getWeeklyRecap } from "@/server/services/weekly-recap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cardLimiter = createRateLimitStore();
const CARD_LIMIT = { limit: 30, windowMs: 5 * 60 * 1000 };
const FORMATS: WeeklyRecapCardFormat[] = ["story", "square", "og"];

type FontBuffers = { regular: ArrayBuffer; bold: ArrayBuffer };
let fontsPromise: Promise<FontBuffers> | null = null;

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

function loadFonts(): Promise<FontBuffers> {
  fontsPromise ??= Promise.all([
    readFile(path.join(process.cwd(), "src/assets/fonts/Vazirmatn-Regular.ttf")),
    readFile(path.join(process.cwd(), "src/assets/fonts/Vazirmatn-Bold.ttf")),
  ]).then(([regular, bold]) => ({
    regular: toArrayBuffer(regular),
    bold: toArrayBuffer(bold),
  }));
  return fontsPromise;
}

/**
 * Personal weekly recap image, generated only for the signed-in learner.
 * Nothing is public and the response is never shared-cached.
 */
export async function GET(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return new Response("برای ساختن کارت هفته باید وارد شوی.", { status: 401 });
  }

  const limited = consumeRateLimit(cardLimiter, `recap-card:${userId}`, CARD_LIMIT);
  if (!limited.allowed) {
    return new Response("درخواست‌های تصویر زیاد بود؛ کمی بعد دوباره تلاش کن.", {
      status: 429,
      headers: {
        "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)),
      },
    });
  }

  const recap = await getWeeklyRecap(userId);
  if (!recap) {
    return new Response("حساب کاربری پیدا نشد.", { status: 404 });
  }

  const url = new URL(request.url);
  const requested = url.searchParams.get("format") ?? "square";
  const format = FORMATS.includes(requested as WeeklyRecapCardFormat)
    ? (requested as WeeklyRecapCardFormat)
    : "square";
  const download = url.searchParams.get("download") === "1";
  const size = WEEKLY_RECAP_CARD_SIZES[format];
  const fonts = await loadFonts();
  const petLabel = recap.pet
    ? `${PET_SPECIES_META[recap.pet.species].label} · ${PET_STAGE_META[recap.pet.stage].label}`
    : null;

  return new ImageResponse(
    (
      <WeeklyRecapCardImage
        format={format}
        name={firstNameFor(recap.name, true)}
        activeDays={recap.week.totals.activeDays}
        answers={recap.week.totals.answers}
        lessons={recap.week.totals.lessons}
        accuracy={recap.accuracy}
        xpEarned={recap.xpEarned}
        streak={recap.streak}
        level={recap.level}
        focusLesson={recap.focusLesson}
        petLabel={petLabel}
        petSpecies={recap.pet?.species ?? null}
        petStage={recap.pet?.stage ?? null}
      />
    ),
    {
      ...size,
      fonts: [
        { name: "Vazirmatn", data: fonts.regular, weight: 400, style: "normal" },
        { name: "Vazirmatn", data: fonts.bold, weight: 700, style: "normal" },
      ],
      headers: {
        "Cache-Control": "private, no-store",
        ...(download
          ? {
              "Content-Disposition": `attachment; filename="narm-weekly-recap-${format}.png"`,
            }
          : {}),
      },
    },
  );
}
