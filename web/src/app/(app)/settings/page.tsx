import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/guards";
import { AVATARS, TIME_ZONE_OPTIONS, isSupportedTimeZone } from "@/domain/settings/options";
import { AvatarArt } from "@/components/avatar-art";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { getUserSettings } from "@/server/services/settings";
import { updateSettingsAction } from "@/server/actions/settings";

export const metadata: Metadata = { title: "تنظیمات" };

type SettingsPageProps = {
  searchParams: Promise<{ saved?: string; error?: string }>;
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function hourLabel(hour: number): string {
  return hour.toLocaleString("fa-IR", { minimumIntegerDigits: 2 });
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const user = await requireUser("/settings");
  const settings = await getUserSettings(user.id);
  if (!settings) redirect("/login");

  const { saved, error } = await searchParams;
  const currentTimeZone = isSupportedTimeZone(settings.timeZone)
    ? settings.timeZone
    : APP_TIME_ZONE;
  const hours = Array.from({ length: 24 }, (_, hour) => hour);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-brand">حساب من</p>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">تنظیمات</h1>
        <p className="max-w-2xl text-sm leading-7 text-muted">
          نام، آواتار و منطقهٔ زمانی روی ناوبری و مرز روز اثر می‌گذارند؛ صدا و
          ساعات آرام فقط رفتار پت را کنترل می‌کنند و هیچ تأثیری روی درس، کوییز،
          XP یا نمره ندارند.
        </p>
      </header>

      {saved ? (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          تنظیمات ذخیره شد.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      <form
        action={updateSettingsAction}
        data-testid="settings-form"
        className="space-y-8"
      >
        <section
          aria-labelledby="profile-title"
          className="space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-card"
        >
          <div>
            <h2 id="profile-title" className="text-lg font-bold text-ink">
              پروفایل
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted">
              ایمیل حساب قابل تغییر نیست؛ برای تغییر آن با پشتیبانی تماس بگیر.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink">
                نام نمایشی
              </label>
              <input
                id="name"
                name="name"
                required
                minLength={2}
                maxLength={40}
                defaultValue={settings.name}
                autoComplete="nickname"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
                ایمیل
              </label>
              <input
                id="email"
                value={settings.email}
                readOnly
                dir="ltr"
                className="w-full cursor-not-allowed rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm text-muted outline-none"
              />
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">آواتار</legend>
            <div className="grid max-w-sm grid-cols-2 gap-3">
              {AVATARS.map((avatar) => (
                <label key={avatar.key} className="cursor-pointer">
                  <input
                    type="radio"
                    name="avatar"
                    value={avatar.key}
                    defaultChecked={settings.avatar === avatar.key}
                    className="peer sr-only"
                  />
                  <span className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface px-2 py-4 text-xs text-muted transition peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                    <span className="grid size-16 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink">
                      <AvatarArt avatar={avatar.key} className="size-14" />
                    </span>
                    {avatar.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section
          aria-labelledby="timezone-title"
          className="space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-card"
        >
          <div>
            <h2 id="timezone-title" className="text-lg font-bold text-ink">
              منطقهٔ زمانی
            </h2>
            <p className="mt-1 text-xs leading-7 text-muted">
              مرز روز استریک، کوئست، XP روزانه و لیدربورد هفتگی از این منطقه
              محاسبه می‌شود. تغییر آن داده‌های قبلی را جابه‌جا نمی‌کند؛ فقط
              محاسبات بعدی با منطقهٔ جدید انجام می‌شوند.
            </p>
          </div>
          <div>
            <label
              htmlFor="timeZone"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              منطقهٔ زمانی
            </label>
            <select
              id="timeZone"
              name="timeZone"
              defaultValue={currentTimeZone}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              {TIME_ZONE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section
          aria-labelledby="pet-title"
          className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-card"
        >
          <div>
            <h2 id="pet-title" className="text-lg font-bold text-ink">
              پت و صدا
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted">
              این گزینه‌ها فقط نمایش پت را کنترل می‌کنند. هیچ XP، محدودیت یا
              نمره‌ای به آن‌ها وابسته نیست.
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                name="soundEnabled"
                defaultChecked={settings.soundEnabled}
                className="mt-0.5 size-4 accent-brand"
              />
              <span>
                صدای پت
                <span className="mt-0.5 block text-xs text-muted">
                  افکت‌های صوتی واکنش‌های پت پخش شوند.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                name="petMuted"
                defaultChecked={settings.petMuted}
                className="mt-0.5 size-4 accent-brand"
              />
              <span>
                بی‌صدا کردن پت
                <span className="mt-0.5 block text-xs text-muted">
                  حباب و واکنش‌ها پنهان می‌شوند، خود پت دیده می‌شود.
                </span>
              </span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="quietHoursStart"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                شروع ساعات آرام
              </label>
              <select
                id="quietHoursStart"
                name="quietHoursStart"
                defaultValue={settings.quietHoursStart}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                {hours.map((hour) => (
                  <option key={hour} value={hour}>
                    {hourLabel(hour)}:۰۰
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="quietHoursEnd"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                پایان ساعات آرام
              </label>
              <select
                id="quietHoursEnd"
                name="quietHoursEnd"
                defaultValue={settings.quietHoursEnd}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                {hours.map((hour) => (
                  <option key={hour} value={hour}>
                    {hourLabel(hour)}:۰۰
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs leading-6 text-muted">
            بازهٔ پیش‌فرض {fa(22)} تا {fa(8)} است و می‌تواند از نیمه‌شب عبور کند.
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            ذخیرهٔ تنظیمات
          </button>
          <span className="text-xs text-muted">
            تغییرات بلافاصله در هدر و داشبورد دیده می‌شوند.
          </span>
        </div>
      </form>
    </div>
  );
}
