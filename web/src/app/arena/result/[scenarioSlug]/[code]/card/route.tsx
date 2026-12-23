import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { connection } from "next/server";
import {
  ARENA_CARD_SIZES,
  ArenaCardImage,
} from "@/components/arena/arena-card-image";
import { getArenaScenario } from "@/domain/arena/catalog";
import { decodeArenaResult } from "@/domain/arena/engine";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { ARENA_CARD_FORMATS, type ArenaCardFormat } from "@/domain/arena/types";
import { isFeatureEnabled } from "@/lib/features";
import { clientAddress } from "@/server/auth/login-throttle";

export const runtime = "nodejs";

/** Best-effort in-memory guard for the expensive image renderer. */
const cardLimiter = createRateLimitStore();
const CARD_LIMIT = { limit: 40, windowMs: 5 * 60 * 1000 };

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

export async function GET(
  request: Request,
  context: { params: Promise<{ scenarioSlug: string; code: string }> },
) {
  // The feature flag is a runtime env value: never serve a cached card while
  // Arena is disabled.
  await connection();

  if (!isFeatureEnabled("arena")) {
    return new Response("آرنا در دسترس نیست.", { status: 404 });
  }

  const { scenarioSlug, code } = await context.params;
  const scenario = getArenaScenario(scenarioSlug);
  const evaluation = scenario ? decodeArenaResult(scenario, code) : null;
  if (!scenario || !evaluation) {
    return new Response("نتیجه پیدا نشد.", { status: 404 });
  }

  const url = new URL(request.url);
  const requested = url.searchParams.get("format") ?? "story";
  const format: ArenaCardFormat = (
    ARENA_CARD_FORMATS as readonly string[]
  ).includes(requested)
    ? (requested as ArenaCardFormat)
    : "story";

  const ip = await clientAddress();
  const limited = consumeRateLimit(cardLimiter, `arena-card:${ip}`, CARD_LIMIT);
  if (!limited.allowed) {
    return new Response("درخواست‌های تصویر زیاد بود؛ کمی بعد دوباره تلاش کن.", {
      status: 429,
      headers: {
        "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)),
      },
    });
  }

  const fonts = await loadFonts();
  const download = url.searchParams.get("download") === "1";

  return new ImageResponse(
    (
      <ArenaCardImage
        format={format}
        scenarioTitle={scenario.title}
        scenarioEnglishTitle={scenario.englishTitle}
        score={evaluation.score}
        verdictTitle={evaluation.verdict.title}
        profileTitle={evaluation.profile.title}
        dimensions={evaluation.dimensions}
        cta="تو هم بحران را مدیریت کن"
      />
    ),
    {
      ...ARENA_CARD_SIZES[format],
      fonts: [
        { name: "Vazirmatn", data: fonts.regular, weight: 400, style: "normal" },
        { name: "Vazirmatn", data: fonts.bold, weight: 700, style: "normal" },
      ],
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
        ...(download
          ? {
              "Content-Disposition": `attachment; filename="narm-arena-${scenario.slug}-${format}.png"`,
            }
          : {}),
      },
    },
  );
}
