import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { petActionSchema } from "@/domain/validation/pet";
import {
  PetError,
  changePetSpecies,
  interactWithPet,
  takePetBubble,
} from "@/server/services/pet";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2 * 1024;

/**
 * Pet interactions (S4-D). Auth is re-checked here because this is the only
 * mutation path for the companion; interactions themselves never write XP,
 * scores or access decisions. The small bond XP is paid only by the attempt
 * pipeline and only on the first completed lesson of a local day.
 */
export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "برای تعامل با پت باید وارد شوی." },
      { status: 401 },
    );
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "حجم درخواست بیش از حد مجاز است." },
      { status: 413 },
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "بدنهٔ درخواست معتبر نیست." },
      { status: 400 },
    );
  }

  const parsed = petActionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "درخواست پت معتبر نیست." },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.action === "bubble") {
      const bubble = await takePetBubble(userId);
      return NextResponse.json({ bubble }, { headers: { "Cache-Control": "no-store" } });
    }

    if (parsed.data.action === "species") {
      const view = await changePetSpecies(userId, parsed.data.species);
      return NextResponse.json({ view }, { headers: { "Cache-Control": "no-store" } });
    }

    const view = await interactWithPet(userId, parsed.data.action);
    return NextResponse.json({ view }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PetError) {
      const status =
        error.code === "cooldown" ? 429 : error.code === "locked" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    console.error("[pet] unexpected failure", error);
    return NextResponse.json(
      { error: "پت الان حال خوبی ندارد؛ کمی بعد دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
