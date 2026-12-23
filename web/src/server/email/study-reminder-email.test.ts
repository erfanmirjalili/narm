import { describe, expect, it } from "vitest";
import { renderStudyReminderEmail } from "./study-reminder-email";

describe("renderStudyReminderEmail", () => {
  it("renders a Persian RTL reminder with digits, links and plain text", () => {
    const message = renderStudyReminderEmail({
      name: "نگار",
      streak: 12,
      dashboardUrl: "https://narm.example/dashboard",
      settingsUrl: "https://narm.example/settings#study-reminder",
      unsubscribeUrl:
        "https://narm.example/reminders/unsubscribe?token=abc",
    });

    expect(message.subject).toBe("استریکت در خطره | نارم");
    expect(message.text).toContain("سلام نگار،");
    expect(message.text).toContain("استریک ۱۲ روزه‌ات");
    expect(message.text).toContain("https://narm.example/dashboard");
    expect(message.text).toContain(
      "https://narm.example/reminders/unsubscribe?token=abc",
    );
    expect(message.html).toContain('dir="rtl"');
    expect(message.html).toContain("استریک ۱۲ روزه‌ات");
    expect(message.html).toContain('href="https://narm.example/dashboard"');
  });

  it("escapes the user-controlled name and links in HTML", () => {
    const message = renderStudyReminderEmail({
      name: '<script>"x"</script>',
      streak: 3,
      dashboardUrl: 'https://narm.example/?a="b"&c=1',
      settingsUrl: "https://narm.example/settings",
      unsubscribeUrl: "https://narm.example/reminders/unsubscribe?token=a&b=1",
    });

    expect(message.html).not.toContain("<script>");
    expect(message.html).toContain(
      "&lt;script&gt;&quot;x&quot;&lt;/script&gt;",
    );
    expect(message.html).toContain("&amp;c=1");
    expect(message.html).toContain("token=a&amp;b=1");
  });

  it("falls back to a generic greeting when the name is missing", () => {
    const message = renderStudyReminderEmail({
      name: "   ",
      streak: 1,
      dashboardUrl: "https://narm.example/dashboard",
      settingsUrl: "https://narm.example/settings",
      unsubscribeUrl: "https://narm.example/reminders/unsubscribe?token=abc",
    });
    expect(message.text).toContain("سلام هم‌مسیر عزیز،");
  });
});
