import { formatFaNumber } from "@/domain/format";
import { escapeHtml } from "./html";

export const STUDY_REMINDER_EMAIL_SUBJECT = "استریکت در خطره | نارم";

/**
 * Persian RTL streak reminder with a plain-text fallback. The learner's name
 * and every URL are escaped because names are user-controlled and the base URL
 * comes from deployment configuration.
 */
export function renderStudyReminderEmail(input: {
  name: string | null;
  streak: number;
  dashboardUrl: string;
  settingsUrl: string;
  unsubscribeUrl: string;
}): { subject: string; text: string; html: string } {
  const greetingName = input.name?.trim() || "هم‌مسیر عزیز";
  const streak = formatFaNumber(input.streak);
  const escapedName = escapeHtml(greetingName);
  const escapedDashboard = escapeHtml(input.dashboardUrl);
  const escapedSettings = escapeHtml(input.settingsUrl);
  const escapedUnsubscribe = escapeHtml(input.unsubscribeUrl);

  const text = [
    `سلام ${greetingName}،`,
    "",
    `استریک ${streak} روزه‌ات امروز در خطره و هنوز فعالیتی برای امروز ثبت نشده است.`,
    "با یک درس کوتاه یا چند پاسخ امروز، استریک را زنده نگه دار:",
    input.dashboardUrl,
    "",
    "برای خاموش کردن این یادآور، از تنظیمات اقدام کن:",
    input.settingsUrl,
    `لغو مستقیم یادآور: ${input.unsubscribeUrl}`,
    "",
    "این ایمیل را چون یادآور مطالعه را خودت فعال کرده‌ای دریافت کردی. بدون فعال‌سازی هیچ یادآوری فرستاده نمی‌شود.",
    "",
    "نارم — یادگیری بازی‌وار طراحی سیستم",
  ].join("\n");

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${STUDY_REMINDER_EMAIL_SUBJECT}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background:#f4f2ec;direction:rtl;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;border-collapse:separate;overflow:hidden;">
      <tr>
        <td style="padding:28px 28px 8px;text-align:right;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#4338ca;letter-spacing:.02em;">نارم · یادگیری بازی‌وار</p>
          <h1 style="margin:0;font-size:22px;line-height:1.6;color:#0f172a;">استریکت در خطره</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:8px 28px 28px;text-align:right;font-size:14px;line-height:1.9;color:#334155;">
          <p style="margin:0 0 12px;">سلام ${escapedName}،</p>
          <p style="margin:0 0 18px;">استریک ${streak} روزه‌ات امروز در خطره و هنوز فعالیتی برای امروز ثبت نشده است. با یک درس کوتاه یا چند پاسخ، استریک را زنده نگه دار.</p>
          <p style="margin:0 0 20px;text-align:center;">
            <a href="${escapedDashboard}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#4338ca;color:#ffffff;font-weight:700;text-decoration:none;">ادامهٔ یادگیری</a>
          </p>
          <p style="margin:0 0 8px;font-size:12px;color:#64748b;">اگر دکمه باز نشد، این نشانی را در مرورگر باز کن:</p>
          <p style="margin:0 0 20px;padding:10px 12px;border-radius:10px;background:#f1f5f9;direction:ltr;text-align:left;font-size:12px;line-height:1.7;color:#334155;word-break:break-all;">${escapedDashboard}</p>
          <p style="margin:0 0 8px;font-size:12px;color:#64748b;">این ایمیل را چون یادآور مطالعه را خودت فعال کرده‌ای دریافت کردی. بدون فعال‌سازی هیچ یادآوری فرستاده نمی‌شود.</p>
          <p style="margin:0;font-size:12px;color:#64748b;">
            <a href="${escapedSettings}" style="color:#4338ca;text-decoration:underline;">مدیریت در تنظیمات</a>
            &nbsp;·&nbsp;
            <a href="${escapedUnsubscribe}" style="color:#4338ca;text-decoration:underline;">لغو یادآور</a>
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 28px;border-top:1px solid #e2e8f0;background:#f8fafc;text-align:right;font-size:11px;color:#64748b;">
          نارم — یادگیری بازی‌وار طراحی سیستم
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject: STUDY_REMINDER_EMAIL_SUBJECT, text, html };
}
