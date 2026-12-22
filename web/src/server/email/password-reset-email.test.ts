import { describe, expect, it } from "vitest";
import {
  PASSWORD_RESET_EMAIL_SUBJECT,
  renderPasswordResetEmail,
} from "./password-reset-email";

const RESET_URL =
  "https://narm.example/reset-password?token=abcDEF_123-xyz";

describe("password reset email template", () => {
  it("renders a Persian RTL email with the reset link and expiry", () => {
    const email = renderPasswordResetEmail({
      name: "سارا",
      resetUrl: RESET_URL,
      expiresMinutes: 60,
    });

    expect(email.subject).toBe(PASSWORD_RESET_EMAIL_SUBJECT);
    expect(email.text).toContain("سلام سارا،");
    expect(email.text).toContain(RESET_URL);
    expect(email.text).toContain("۶۰ دقیقه");
    expect(email.text).toContain("فقط یک بار");
    expect(email.html).toContain('dir="rtl"');
    expect(email.html).toContain(RESET_URL);
    expect(email.html).toContain("۶۰ دقیقه");
  });

  it("falls back to a generic greeting and escapes user-controlled values", () => {
    const email = renderPasswordResetEmail({
      name: '  <script>alert("x")</script>  ',
      resetUrl: "https://narm.example/reset-password?token=a&b=1",
    });

    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    expect(email.html).toContain("token=a&amp;b=1");
    expect(email.text).toContain("فقط یک بار");

    const noName = renderPasswordResetEmail({
      name: null,
      resetUrl: RESET_URL,
    });
    expect(noName.text).toContain("سلام هم‌مسیر عزیز،");
  });
});
