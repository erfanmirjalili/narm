import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  configuredAppUrl: vi.fn(),
  runDueStudyReminders: vi.fn(),
}));

vi.mock("@/server/http/base-url", () => ({
  configuredAppUrl: mocks.configuredAppUrl,
}));

vi.mock("@/server/services/study-reminders", () => ({
  runDueStudyReminders: mocks.runDueStudyReminders,
}));

import { GET, POST } from "./route";

const originalSecret = process.env.REMINDER_CRON_SECRET;

function request(method: "GET" | "POST", secret?: string): Request {
  return new Request("https://narm.example/api/reminders/run", {
    method,
    headers: secret === undefined ? undefined : { Authorization: `Bearer ${secret}` },
  });
}

describe("reminder scheduler endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.configuredAppUrl.mockReturnValue("https://narm.example");
    process.env.REMINDER_CRON_SECRET = "cron-secret";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.REMINDER_CRON_SECRET;
    } else {
      process.env.REMINDER_CRON_SECRET = originalSecret;
    }
  });

  it("refuses to run when the cron secret is not configured", async () => {
    delete process.env.REMINDER_CRON_SECRET;

    const response = await POST(request("POST", "cron-secret"));

    expect(response.status).toBe(503);
    expect(mocks.runDueStudyReminders).not.toHaveBeenCalled();
  });

  it("rejects missing or wrong credentials with 401", async () => {
    const missing = await POST(request("POST"));
    const wrong = await GET(request("GET", "not-the-secret"));

    expect(missing.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(mocks.runDueStudyReminders).not.toHaveBeenCalled();
  });

  it("requires NEXT_PUBLIC_APP_URL to build reminder links", async () => {
    mocks.configuredAppUrl.mockReturnValue(null);

    const response = await POST(request("POST", "cron-secret"));

    expect(response.status).toBe(503);
    expect(mocks.runDueStudyReminders).not.toHaveBeenCalled();
  });

  it("runs the scheduler for an authorized GET or POST and disables caching", async () => {
    mocks.runDueStudyReminders.mockResolvedValue({ due: 2, sent: 1, failed: 1 });

    const post = await POST(request("POST", "cron-secret"));
    const get = await GET(request("GET", "cron-secret"));

    expect(post.status).toBe(200);
    expect(post.headers.get("cache-control")).toBe("no-store");
    expect(await post.json()).toEqual({ ok: true, due: 2, sent: 1, failed: 1 });
    expect(get.status).toBe(200);
    expect(mocks.runDueStudyReminders).toHaveBeenCalledTimes(2);
    expect(mocks.runDueStudyReminders).toHaveBeenCalledWith({
      baseUrl: "https://narm.example",
    });
  });

  it("returns 500 when the scheduler throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.runDueStudyReminders.mockRejectedValue(new Error("database down"));

    const response = await POST(request("POST", "cron-secret"));

    expect(response.status).toBe(500);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
