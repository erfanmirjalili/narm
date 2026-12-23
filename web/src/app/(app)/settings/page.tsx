import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/guards";
import { AVATARS, TIME_ZONE_OPTIONS, isSupportedTimeZone } from "@/domain/settings/options";
import { AvatarArt } from "@/components/avatar-art";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { getUserSettings } from "@/server/services/settings";
import { changePasswordAction, updateSettingsAction } from "@/server/actions/settings";
import { PageHeader } from "@/components/ui";
import { BellIcon, ClockIcon, LockIcon, PaletteIcon, PawIcon, SettingsIcon, UserIcon } from "@/components/icons";

export const metadata: Metadata = { title: "تنظیمات" };

type SettingsPageProps = {
  searchParams: Promise<{
    saved?: string;
    error?: string;
    passwordChanged?: string;
    passwordError?: string;
  }>;
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function hourLabel(hour: number): string {
  return hour.toLocaleString("fa-IR", { minimumIntegerDigits: 2 });
}

const inputClass =
  "w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15";

const selectClass = `${inputClass} appearance-none`;

function SectionCard({
  id,
  icon: Icon,
  title,
  description,
  children,
  tone = "brand",
}: {
  id: string;
  icon: typeof UserIcon;
  title: string;
  description: string;
  children: React.ReactNode;
  tone?: "brand" | "accent" | "warn";
}) {
  const tones = {
    brand: "bg-brand-soft text-brand-ink ring-brand/25",
    accent: "bg-accent-soft text-accent-ink ring-accent/25",
    warn: "bg-warn-soft text-warn-ink ring-warn/25",
  } as const;

  return (
    <section
      aria-labelledby={id}
      className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-12 -top-16 size-40 rounded-full bg-brand/5 blur-2xl"
      />
      <div className="relative flex items-start gap-3.5">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ring-1 ring-inset ${tones[tone]}`}>
          <Icon className="size-5" />
        </span>
        <div>
          <h2 id={id} className="text-lg font-bold text-ink">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-7 text-muted">{description}</p>
        </div>
      </div>
      <div className="relative mt-5">{children}</div>
    </section>
  );
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const user = await requireUser("/settings");
  const settings = await getUserSettings(user.id);
  if (!settings) redirect("/login");

  const { saved, error, passwordChanged, passwordError } = await searchParams;
  const currentTimeZone = isSupportedTimeZone(settings.timeZone)
    ? settings.timeZone
    : APP_TIME_ZONE;
  const hours = Array.from({ length: 24 }, (_, hour) => hour);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-7">
      <PageHeader
        eyebrow="حساب من"
        icon={SettingsIcon}
        title="تنظیمات"
        description="نام، آواتار و منطقهٔ زمانی روی ناوبری و مرز روز اثر می‌گذارند؛ صدا، سکوت همراه و ساعات آرام رفتار پت را کنترل می‌کنند. یادآور مطالعه اختیاری است و هیچ تأثیری روی درس، کوییز، XP یا نمره ندارد."
      />

      {saved ? (
        <p
          role="status"
          className="rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink ring-1 ring-inset ring-accent/25"
        >
          تنظیمات ذخیره شد.
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {error}
        </p>
      ) : null}

      <form
        action={updateSettingsAction}
        data-testid="settings-form"
        className="space-y-5"
      >
        <SectionCard
          id="profile-title"
          icon={UserIcon}
          title="پروفایل"
          description="ایمیل حساب قابل تغییر نیست؛ برای تغییر آن با پشتیبانی تماس بگیر."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-ink-soft">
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
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink-soft">
                ایمیل
              </label>
              <input
                id="email"
                value={settings.email}
                readOnly
                dir="ltr"
                className="w-full cursor-not-allowed rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted outline-none"
              />
            </div>
          </div>

          <fieldset className="mt-5">
            <legend className="mb-2.5 text-sm font-semibold text-ink-soft">آواتار</legend>
            <div className="grid max-w-md grid-cols-2 gap-3">
              {AVATARS.map((avatar) => (
                <label key={avatar.key} className="cursor-pointer">
                  <input
                    type="radio"
                    name="avatar"
                    value={avatar.key}
                    defaultChecked={settings.avatar === avatar.key}
                    className="peer sr-only"
                  />
                  <span className="relative flex flex-col items-center gap-2.5 overflow-hidden rounded-3xl border border-line bg-surface-2/50 px-3 py-5 text-sm font-semibold text-ink-soft transition hover:border-line-strong peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-checked:shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_15%,transparent)] peer-focus-visible:ring-4 peer-focus-visible:ring-brand/25">
                    <span className="absolute -end-6 -top-8 size-20 rounded-full bg-brand/10 blur-xl" />
                    <span className="relative grid size-20 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink shadow-sm ring-4 ring-surface">
                      <AvatarArt avatar={avatar.key} className="size-[4.5rem]" />
                    </span>
                    <span className="relative">{avatar.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </SectionCard>

        <SectionCard
          id="timezone-title"
          icon={ClockIcon}
          tone="accent"
          title="منطقهٔ زمانی"
          description="مرز روز استریک، کوئست، XP روزانه و لیدربورد هفتگی از این منطقه محاسبه می‌شود. تغییر آن داده‌های قبلی را جابه‌جا نمی‌کند؛ فقط محاسبات بعدی با منطقهٔ جدید انجام می‌شوند."
        >
          <div>
            <label
              htmlFor="timeZone"
              className="mb-1.5 block text-sm font-semibold text-ink-soft"
            >
              منطقهٔ زمانی
            </label>
            <select
              id="timeZone"
              name="timeZone"
              defaultValue={currentTimeZone}
              className={selectClass}
            >
              {TIME_ZONE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </SectionCard>

        <SectionCard
          id="study-reminder"
          icon={BellIcon}
          tone="accent"
          title="یادآور مطالعه"
          description="اختیاری و فقط ایمیلی: اگر امروز هنوز فعالیتی نداشته باشی و استریکت در خطر باشد، در ساعت انتخابی یک ایمیل یادآور برایت می‌فرستیم. بدون فعال‌کردن این گزینه هیچ یادآوری ارسال نمی‌شود و هر زمان می‌توانی خاموشش کنی."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface-2/50 p-4 text-sm text-ink transition hover:border-line-strong has-[:checked]:border-brand/40 has-[:checked]:bg-brand-soft/50">
              <input
                type="checkbox"
                name="studyReminderEnabled"
                defaultChecked={settings.studyReminderEnabled}
                className="mt-0.5 size-4 shrink-0 accent-brand"
              />
              <span>
                <span className="block font-bold">یادآور ایمیلی استریک</span>
                <span className="mt-0.5 block text-sm leading-6 text-muted">
                  فقط وقتی استریک زنده‌ات امروز در خطر باشد و در ساعات آرام نباشی.
                </span>
              </span>
            </label>

            <div>
              <label
                htmlFor="studyReminderHour"
                className="mb-1.5 block text-sm font-semibold text-ink-soft"
              >
                ساعت یادآور (به وقت منطقهٔ زمانی تو)
              </label>
              <select
                id="studyReminderHour"
                name="studyReminderHour"
                defaultValue={settings.studyReminderHour}
                className={selectClass}
              >
                {hours.map((hour) => (
                  <option key={hour} value={hour}>
                    {hourLabel(hour)}:۰۰
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs leading-6 text-muted">
            ساعت یادآور نباید داخل ساعات آرام باشد. هر ایمیل یادآور لینک مستقیم
            لغو دارد و با برداشتن تیک بالا و ذخیرهٔ تنظیمات هم بلافاصله خاموش
            می‌شود.
          </p>
        </SectionCard>

        <SectionCard
          id="pet-title"
          icon={PawIcon}
          tone="warn"
          title="پت و صدا"
          description="صدا و سکوت فقط نمایش همراه را کنترل می‌کنند و روی رشد، خاطره‌ها یا XP اثری ندارند؛ ساعات آرام علاوه بر پت، در ارسال یادآور مطالعه هم رعایت می‌شود. هیچ XP، محدودیت یا نمره‌ای به این گزینه‌ها وابسته نیست."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface-2/50 p-4 text-sm text-ink transition hover:border-line-strong has-[:checked]:border-brand/40 has-[:checked]:bg-brand-soft/50">
              <input
                type="checkbox"
                name="soundEnabled"
                defaultChecked={settings.soundEnabled}
                className="mt-0.5 size-4 shrink-0 accent-brand"
              />
              <span>
                <span className="block font-bold">صدای پت</span>
                <span className="mt-0.5 block text-sm leading-6 text-muted">
                  افکت‌های صوتی واکنش‌های پت پخش شوند.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface-2/50 p-4 text-sm text-ink transition hover:border-line-strong has-[:checked]:border-brand/40 has-[:checked]:bg-brand-soft/50">
              <input
                type="checkbox"
                name="petMuted"
                defaultChecked={settings.petMuted}
                className="mt-0.5 size-4 shrink-0 accent-brand"
              />
              <span>
                <span className="block font-bold">بی‌صدا کردن پت</span>
                <span className="mt-0.5 block text-sm leading-6 text-muted">
                  حباب و واکنش‌ها پنهان می‌شوند، خود پت دیده می‌شود.
                </span>
              </span>
            </label>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="quietHoursStart"
                className="mb-1.5 block text-sm font-semibold text-ink-soft"
              >
                شروع ساعات آرام
              </label>
              <select
                id="quietHoursStart"
                name="quietHoursStart"
                defaultValue={settings.quietHoursStart}
                className={selectClass}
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
                className="mb-1.5 block text-sm font-semibold text-ink-soft"
              >
                پایان ساعات آرام
              </label>
              <select
                id="quietHoursEnd"
                name="quietHoursEnd"
                defaultValue={settings.quietHoursEnd}
                className={selectClass}
              >
                {hours.map((hour) => (
                  <option key={hour} value={hour}>
                    {hourLabel(hour)}:۰۰
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-sm leading-7 text-muted">
            <PaletteIcon className="size-4 shrink-0 text-brand" />
            بازهٔ پیش‌فرض {fa(22)} تا {fa(8)} است و می‌تواند از نیمه‌شب عبور کند.
          </p>
        </SectionCard>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="px-1 text-sm text-muted">
            تغییرات بلافاصله در هدر و داشبورد دیده می‌شوند.
          </span>
          <button
            type="submit"
            className="rounded-2xl bg-brand px-6 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
          >
            ذخیرهٔ تنظیمات
          </button>
        </div>
      </form>

      <form
        id="password"
        action={changePasswordAction}
        data-testid="password-form"
        className="space-y-5"
        noValidate
      >
        <SectionCard
          id="password-title"
          icon={LockIcon}
          tone="accent"
          title="تغییر رمز عبور"
          description="رمز فعلی را برای تأیید وارد کن. رمز جدید حداقل ۸ کاراکتر باشد و بهتر است با رمز فعلی متفاوت و غیرقابل‌حدس باشد."
        >
          {passwordChanged ? (
            <p
              role="status"
              className="mb-4 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink ring-1 ring-inset ring-accent/25"
            >
              رمز عبور با موفقیت تغییر کرد.
            </p>
          ) : null}
          {passwordError ? (
            <p
              role="alert"
              className="mb-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink ring-1 ring-inset ring-danger/25"
            >
              {passwordError}
            </p>
          ) : null}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="currentPassword"
                className="mb-1.5 block text-sm font-semibold text-ink-soft"
              >
                رمز عبور فعلی
              </label>
              <input
                id="currentPassword"
                name="currentPassword"
                type="password"
                required
                maxLength={72}
                autoComplete="current-password"
                dir="ltr"
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="newPassword"
                  className="mb-1.5 block text-sm font-semibold text-ink-soft"
                >
                  رمز عبور جدید
                </label>
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  dir="ltr"
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1.5 block text-sm font-semibold text-ink-soft"
                >
                  تکرار رمز جدید
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  dir="ltr"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              className="rounded-2xl bg-brand px-6 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
            >
              تغییر رمز عبور
            </button>
          </div>
        </SectionCard>
      </form>

      <nav
        aria-label="راهنما و پشتیبانی"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2/40 px-4 py-3 text-xs text-muted"
      >
        <span>پرسش یا مشکلی داری؟</span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/help" className="font-semibold text-brand-ink transition hover:text-brand">
            راهنما
          </Link>
          <Link href="/privacy" className="font-semibold text-brand-ink transition hover:text-brand">
            حریم خصوصی
          </Link>
          <Link href="/contact" className="font-semibold text-brand-ink transition hover:text-brand">
            تماس با ما
          </Link>
        </span>
      </nav>
    </div>
  );
}
