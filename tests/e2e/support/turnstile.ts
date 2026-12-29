import type { Page } from "@playwright/test";

// API-only tests run against a loopback backend using Cloudflare's test credentials.
export const dummyTurnstileToken = "XXXX.DUMMY.TOKEN.XXXX";

// Browser unit tests exercise callbacks independently from the live Cloudflare service.
export async function mockTurnstile(page: Page, manual = false) {
  await page.route("**/api/membership/auth/turnstile", (route) =>
    route.fulfill({ json: { success: true, data: { siteKey: "test-site" } } }),
  );
  await page.route(
    "https://challenges.cloudflare.com/turnstile/v0/api.js?*",
    (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
        let current, counter = 0;
        window.turnstile = {
          render(host, options) {
            if (options.sitekey !== "test-site") throw Error("Unexpected key");
            current = options;
            host.dataset.challenge = options.action;
            host.dataset.size = options.size;
            window.solveChallenge = () => current.callback(current.action + "-" + (++counter));
            window.expireChallenge = () => current["expired-callback"]();
            window.failChallenge = () => current["error-callback"]();
            if (!${manual}) window.solveChallenge();
            return "test-widget";
          },
          reset() { if (!${manual}) window.solveChallenge(); },
          remove() { current = null; }
        };
      `,
      }),
  );
}
