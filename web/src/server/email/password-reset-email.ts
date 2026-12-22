import { PASSWORD_RESET_TTL_MINUTES } from "@/domain/auth/password-reset";
import { formatFaNumber } from "@/domain/format";

export const PASSWORD_RESET_EMAIL_SUBJECT = "بازیابی رمز عبور نارم";

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      (
        {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        } as const
      )[character as "&" | "<" | ">" | '"' | "'"],
  );
}

/**
 * Persian RTL reset email with a plain-text fallback. The name is escaped
 * because it is user-controlled; the URL is built server-side and escaped too.
 */
export function renderPasswordResetEmail(input: {
  name: string | null;
  resetUrl: string;
  expiresMinutes?: number;
}): { subject: string; text: string; html: string } {
  const expiresMinutes = input.expiresMinutes ?? PASSWORD_RESET_TTL_MINUTES;
  const expiry = formatFaNumber(expiresMinutes);
  const greetingName = input.name?.trim() || "هم‌مسیر عزیز";
  const escapedName = escapeHtml(greetingName);
  const escapedUrl = escapeHtml(input.resetUrl);

  const text = [
    `سلام ${greetingName}،`,
    "",
    "برای حساب نارم تو درخواست بازیابی رمز عبور ثبت شده است.",
    "برای تعیین رمز جدید، این لینک را باز کن:",
    input.resetUrl,
    "",
    `این لینک ${expiry} دقیقه اعتبار دارد و فقط یک بار استفاده می‌شود.`,
    "اگر این درخواست را تو نداده‌ای، این ایمیل را نادیده بگیر؛ رمز فعلی‌ات تغییر نمی‌کند.",
    "",
    "نارم — یادگیری بازی‌وار طراحی سیستم",
  ].join("\n");

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${PASSWORD_RESET_EMAIL_SUBJECT}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background:#f4f2ec;direction:rtl;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;border-collapse:separate;overflow:hidden;">
      <tr>
        <td style="padding:28px 28px 8px;text-align:right;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#4338ca;letter-spacing:.02em;">نارم · یادگیری بازی‌وار</p>
          <h1 style="margin:0;font-size:22px;line-height:1.6;color:#0f172a;">بازیابی رمز عبور</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:8px 28px 28px;text-align:right;font-size:14px;line-height:1.9;color:#334155;">
          <p style="margin:0 0 12px;">سلام ${escapedName}،</p>
          <p style="margin:0 0 18px;">برای حساب نارم تو درخواست بازیابی رمز عبور ثبت شده است. با دکمهٔ زیر یک رمز جدید انتخاب کن.</p>
          <p style="margin:0 0 20px;text-align:center;">
            <a href="${escapedUrl}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#4338ca;color:#ffffff;font-weight:700;text-decoration:none;">تعیین رمز جدید</a>
          </p>
          <p style="margin:0 0 8px;font-size:12px;color:#64748b;">اگر دکمه باز نشد، این نشانی را در مرورگر باز کن:</p>
          <p style="margin:0 0 20px;padding:10px 12px;border-radius:10px;background:#f1f5f9;direction:ltr;text-align:left;font-size:12px;line-height:1.7;color:#334155;word-break:break-all;">${escapedUrl}</p>
          <p style="margin:0 0 8px;">این لینک ${expiry} دقیقه اعتبار دارد و فقط یک بار استفاده می‌شود.</p>
          <p style="margin:0;font-size:12px;color:#64748b;">اگر این درخواست را تو نداده‌ای، این ایمیل را نادیده بگیر؛ رمز فعلی‌ات تغییر نمی‌کند.</p>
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

  return { subject: PASSWORD_RESET_EMAIL_SUBJECT, text, html };
}
