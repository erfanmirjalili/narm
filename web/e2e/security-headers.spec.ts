import { expect, test, type Page } from "@playwright/test";

const nonceFromCsp = /'nonce-([A-Za-z0-9+/]+={0,2})'/;

function directive(csp: string, name: string): string | undefined {
  return csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));
}

async function trackCspViolations(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __cspViolations: string[] };
    state.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      state.__cspViolations.push(
        `${event.effectiveDirective}:${event.blockedURI}`,
      );
    });
  });
}

async function violations(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: string[] }).__cspViolations ??
      [],
  );
}

test("every document gets a fresh nonce and all scripts are trusted", async ({
  page,
  request,
}) => {
  await trackCspViolations(page);
  await page.addInitScript(() => {
    window.localStorage.setItem("narm-theme", "pink");
  });

  const response = await page.goto("/login");
  expect(response?.ok()).toBeTruthy();

  const csp = response?.headers()["content-security-policy"];
  expect(csp).toBeTruthy();
  const scriptSrc = directive(csp!, "script-src");
  expect(scriptSrc).toContain("'strict-dynamic'");
  expect(scriptSrc).not.toContain("'unsafe-inline'");
  expect(scriptSrc).not.toContain("'unsafe-eval'");

  const nonce = nonceFromCsp.exec(csp!)?.[1];
  expect(nonce).toBeTruthy();

  // The inline pre-paint theme script executed under the nonce.
  await expect(page.locator("html")).toHaveAttribute("data-theme", "pink");
  await expect(page.getByRole("heading").first()).toBeVisible();

  // Browsers hide nonce attributes from the DOM API, so verify the served
  // HTML directly: every script, including the theme bootstrap, is trusted.
  const html = await response!.text();
  const scriptTags = html.match(/<script\b[^>]*>/g) ?? [];
  expect(scriptTags.length).toBeGreaterThan(0);
  const scriptNonces = scriptTags.map(
    (tag) => /\bnonce="([^"]+)"/.exec(tag)?.[1] ?? null,
  );
  expect(scriptNonces).not.toContain(null);
  expect(new Set(scriptNonces)).toEqual(new Set([nonce]));

  // Hydration and client rendering produced no CSP violations.
  await expect.poll(() => violations(page)).toEqual([]);

  const nextResponse = await request.get("/login");
  const nextCsp = nextResponse.headers()["content-security-policy"];
  expect(nextCsp).toBeTruthy();
  const nextNonce = nonceFromCsp.exec(nextCsp!)?.[1];
  expect(nextNonce).toBeTruthy();
  expect(nextNonce).not.toBe(nonce);
});

test("untrusted inline scripts are blocked while the page still hydrates", async ({
  page,
}) => {
  await trackCspViolations(page);
  await page.route("**/login", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({
      response,
      body: html.replace(
        "</body>",
        "<script>window.__injectedScriptRan = true;</script></body>",
      ),
    });
  });

  const response = await page.goto("/login");
  expect(response?.headers()["content-security-policy"]).toBeTruthy();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading").first()).toBeVisible();

  const ran = await page.evaluate(() =>
    Boolean(
      (window as unknown as { __injectedScriptRan?: boolean })
        .__injectedScriptRan,
    ),
  );
  expect(ran).toBe(false);

  const blocked = await violations(page);
  expect(blocked.some((entry) => entry.startsWith("script-src"))).toBe(true);
  await expect(page.getByRole("heading").first()).toBeVisible();
});
