import type {
  ArenaDimension,
  ArenaDimensionScore,
  ArenaProfile,
  ArenaProfileKey,
  ArenaVerdict,
} from "./types";

export const ARENA_DIMENSION_LABELS: Record<ArenaDimension, string> = {
  diagnosis: "تشخیص و شواهد",
  architecture: "معماری و مقیاس",
  reliability: "پایداری و درستی",
  execution: "سرعت اقدام",
};

/**
 * Decision styles are content outcomes of this one scenario, not a scientific
 * personality test or a claim about job readiness. Keep the copy playful and
 * clearly tied to the simulated decisions.
 */
export const ARENA_PROFILES: Record<ArenaProfileKey, ArenaProfile> = {
  detective: {
    key: "detective",
    title: "کارآگاه سیستم",
    englishTitle: "SYSTEM DETECTIVE",
    tagline: "اول علت را پیدا می‌کنی، بعد دست به تغییر می‌زنی.",
    description:
      "قبل از ارائهٔ راه‌حل، دنبال ریشهٔ مشکل و شواهد می‌گردی تا تغییر بعدی‌ات هدفمند باشد.",
  },
  architect: {
    key: "architect",
    title: "معمار آینده‌نگر",
    englishTitle: "FUTURE ARCHITECT",
    tagline: "به ساختار و مسیر رشد سیستم فکر می‌کنی.",
    description:
      "راه‌حل را طوری می‌چینی که با بزرگ‌ترشدن بار هم قابل نگهداری بماند و فقط امروز را حل نکند.",
  },
  guardian: {
    key: "guardian",
    title: "نگهبان پایداری",
    englishTitle: "RELIABILITY GUARDIAN",
    tagline: "درستی داده و جلوگیری از خرابی برایت اولویت دارد.",
    description:
      "حتی زیر فشار هم مرزهای درستی، بازیابی و جلوگیری از خرابی را رها نمی‌کنی.",
  },
  builder: {
    key: "builder",
    title: "سازندهٔ سریع",
    englishTitle: "RAPID BUILDER",
    tagline: "سریع دست‌به‌کار می‌شوی و با بازخورد مسیر را اصلاح می‌کنی.",
    description:
      "در بحران معطل نمی‌کنی؛ اقدام می‌کنی و بعد با دیدن نتیجه، تصمیم بعدی را تنظیم می‌کنی.",
  },
  pragmatist: {
    key: "pragmatist",
    title: "مهندس عمل‌گرا",
    englishTitle: "PRAGMATIC ENGINEER",
    tagline: "بین سرعت، هزینه و پایداری تعادل پیدا می‌کنی.",
    description:
      "دنبال راه‌حل کامل و بی‌نقص نیستی؛ راه‌حلی متناسب با محدودیت‌ها انتخاب می‌کنی و هزینه‌ها را می‌سنجی.",
  },
};

const DIMENSION_TO_PROFILE: Record<ArenaDimension, ArenaProfileKey> = {
  diagnosis: "detective",
  architecture: "architect",
  reliability: "guardian",
  execution: "builder",
};

/** Two near-equal top dimensions read as a pragmatic balance, not a fluke. */
const BALANCED_MARGIN = 6;

export function selectArenaProfile(
  dimensions: ArenaDimensionScore[],
): ArenaProfile {
  const ranked = [...dimensions].sort((a, b) => b.value - a.value);
  const top = ranked[0];
  const second = ranked[1];

  if (!top || top.value === 0) return ARENA_PROFILES.pragmatist;
  if (second && top.value - second.value < BALANCED_MARGIN) {
    return ARENA_PROFILES.pragmatist;
  }
  return ARENA_PROFILES[DIMENSION_TO_PROFILE[top.key]];
}

export function arenaVerdictFor(score: number): ArenaVerdict {
  const safe = Math.min(100, Math.max(0, Math.round(score)));
  if (safe >= 85) {
    return {
      title: "بحران مدیریت شد!",
      description:
        "تصمیم‌هایت سیستم را از لبهٔ بحران برگرداند و شاخص‌ها را به وضعیت قابل‌قبول رساند.",
    };
  }
  if (safe >= 70) {
    return {
      title: "بحران تا حد زیادی مهار شد",
      description:
        "سیستم پایدارتر شد، هرچند یک یا دو معامله هنوز جای بهبود دارد.",
    };
  }
  if (safe >= 50) {
    return {
      title: "بحران مهار شد، اما شکننده",
      description:
        "سرویس برگشت، ولی بعضی تصمیم‌ها هزینه یا ریسک باقی گذاشتند. می‌توانی مسیر دیگری را امتحان کنی.",
    };
  }
  return {
    title: "بحران از کنترل خارج شد",
    description:
      "سیستم هنوز زیر فشار است. اشکالی ندارد؛ یک بار دیگر با تصمیم‌های متفاوت امتحان کن.",
  };
}
