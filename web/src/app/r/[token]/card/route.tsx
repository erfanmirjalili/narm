import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import {
  SHARE_CARD_SIZES,
  ShareCardImage,
  type ShareCardFormat,
} from "@/components/share-card-image";
import { PET_SPECIES_META, PET_STAGE_META } from "@/domain/pet";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import {
  buildShareCardText,
  sharePercent,
} from "@/domain/share/result-share";
import { clientAddress } from "@/server/auth/login-throttle";
import { getResultShare } from "@/server/services/result-share";

export const runtime = "nodejs";

/** Best-effort in-memory guard for the expensive image renderer. */
const cardLimiter = createRateLimitStore();
const CARD_LIMIT = { limit: 30, windowMs: 5 * 60 * 1000 };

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

const FORMATS: ShareCardFormat[] = ["story", "square", "og"];

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const url = new URL(request.url);
  const requested = url.searchParams.get("format") ?? "story";
  const format = FORMATS.includes(requested as ShareCardFormat)
    ? (requested as ShareCardFormat)
    : "story";

  const ip = await clientAddress();
  const limited = consumeRateLimit(cardLimiter, `card:${ip}`, CARD_LIMIT);
  if (!limited.allowed) {
    return new Response("درخواست‌های تصویر زیاد بود؛ کمی بعد دوباره تلاش کن.", {
      status: 429,
      headers: {
        "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)),
      },
    });
  }

  const share = await getResultShare(token);
  if (!share) {
    return new Response("نتیجه پیدا نشد.", { status: 404 });
  }

  const size = SHARE_CARD_SIZES[format];
  const petLabel =
    share.petSpecies && share.petStage
      ? `${PET_SPECIES_META[share.petSpecies].label} · ${PET_STAGE_META[share.petStage].label}`
      : null;
  const text = buildShareCardText({
    courseTitle: share.courseTitle,
    lessonTitle: share.lessonTitle,
    score: share.score,
    maxScore: share.maxScore,
    studentName: share.studentName,
    streak: share.streak,
    level: share.level,
    petLabel,
  });
  const fonts = await loadFonts();
  const download = url.searchParams.get("download") === "1";

  return new ImageResponse(
    (
      <ShareCardImage
        format={format}
        courseTitle={share.courseTitle}
        lessonTitle={share.lessonTitle}
        studentName={share.studentName}
        score={share.score}
        maxScore={share.maxScore}
        streak={share.streak}
        level={share.level}
        petLabel={petLabel}
        petSpecies={share.petSpecies}
        petStage={share.petStage}
        percent={sharePercent(share.score, share.maxScore)}
        cta={text.cta}
      />
    ),
    {
      ...size,
      fonts: [
        { name: "Vazirmatn", data: fonts.regular, weight: 400, style: "normal" },
        { name: "Vazirmatn", data: fonts.bold, weight: 700, style: "normal" },
      ],
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
        ...(download
          ? {
              "Content-Disposition": `attachment; filename="narm-result-${format}.png"`,
            }
          : {}),
      },
    },
  );
}
