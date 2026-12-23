import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { petActionSchema } from "@/domain/validation/pet";
import { readJsonBody } from "@/server/http/json-body";
import {
  PetError,
  adoptCompanion,
  setPetAccessory,
  takePetBubble,
} from "@/server/services/pet";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2 * 1024;

/**
 * Companion mutations. Auth is re-checked here because this is the only
 * mutation path for the companion: one-shot adoption, an optional speech
 * bubble and optional milestone keepsakes. None of these write XP, scores or
 * access decisions; the small bond XP is paid only by the attempt pipeline on
 * the first completed lesson of a local day.
 */
export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "برای تعامل با همراه باید وارد شوی." },
      { status: 401 },
    );
  }

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = petActionSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "درخواست همراه معتبر نیست." },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.action === "bubble") {
      const bubble = await takePetBubble(userId);
      return NextResponse.json({ bubble }, { headers: { "Cache-Control": "no-store" } });
    }

    if (parsed.data.action === "adopt") {
      const view = await adoptCompanion(userId, {
        name: parsed.data.name,
        species: parsed.data.species,
      });
      return NextResponse.json({ view }, { headers: { "Cache-Control": "no-store" } });
    }

    const view = await setPetAccessory(userId, parsed.data.key);
    return NextResponse.json({ view }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PetError) {
      const status =
        error.code === "cooldown"
          ? 429
          : error.code === "locked"
            ? 409
            : error.code === "not_found"
              ? 404
              : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    console.error("[pet] unexpected failure", error);
    return NextResponse.json(
      { error: "همراهت الان حال خوبی ندارد؛ کمی بعد دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
