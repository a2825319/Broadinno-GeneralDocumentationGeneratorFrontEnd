import { test, expect } from "@playwright/test";
import { mockTurnstile } from "../support/turnstile";

test.use({ storageState: { cookies: [], origins: [] } });

for (const action of ["login", "register"]) {
  test(`${action} 每次送出都要有效的驗證結果，失效或伺服器退回時須重新驗證`, async ({
    page,
  }) => {
    await mockTurnstile(page, true);
    await page.setViewportSize({ width: 320, height: 680 });
    const submitted: string[] = [];
    await page.route("**/api/membership/auth/" + action, (route) => {
      submitted.push(route.request().postDataJSON().turnstileToken);
      return route.fulfill({
        status: 403,
        json: {
          success: false,
          error: { code: "TURNSTILE_REJECTED", message: "人機驗證已過期" },
        },
      });
    });
    await page.goto("/" + action);
    const challenge = page.locator("[data-challenge]");
    await expect(challenge).toHaveAttribute("data-challenge", action);
    await expect(challenge).toHaveAttribute("data-size", "compact");
    const submit = page.locator("form button[type=submit]");
    if (action === "register") {
      await page.locator("#register-email").fill("test@example.org");
      await page.locator("#register-displayName").fill("測試");
      await page.locator("#register-password").fill("Example1!");
      await page.locator("#register-confirmPassword").fill("Example1!");
    } else {
      await page.locator("#login-account-input").fill("test@example.org");
      await page.locator("#login-password-input").fill("Example1!");
    }
    await expect(submit).toBeDisabled();
    await page
      .locator("form")
      .evaluate((form: HTMLFormElement) => form.requestSubmit());
    await page.evaluate("window.solveChallenge()");
    await expect(submit).toBeEnabled();
    await page.evaluate("window.expireChallenge()");
    await expect(submit).toBeDisabled();
    await page.evaluate("window.failChallenge()");
    await page.getByRole("button", { name: "重新驗證" }).click();
    await expect(page.getByRole("button", { name: "重新驗證" })).toHaveCount(0);
    await page.waitForFunction(
      "window.turnstile && document.querySelector('[data-challenge]')",
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(challenge).toHaveAttribute("data-size", "flexible");
    await page.evaluate("window.solveChallenge()");
    await submit.click();
    await expect(page.getByText("人機驗證已過期").first()).toBeVisible();
    await expect(submit).toBeDisabled();
    expect(submitted).toEqual([action + "-2"]);
    await page.evaluate("window.solveChallenge()");
    await submit.click();
    await expect.poll(() => submitted).toEqual([action + "-2", action + "-3"]);
  });
}

test("驗證程式無法載入時保持停用，可重新連線", async ({ page }) => {
  await mockTurnstile(page);
  await page.route(
    "https://challenges.cloudflare.com/turnstile/v0/api.js?*",
    (route) => route.abort(),
    { times: 1 },
  );
  await page.goto("/login");
  await expect(page.locator("#login-submit-button")).toBeDisabled();
  await page.getByRole("button", { name: "重新驗證" }).click();
  await expect(page.locator("#login-submit-button")).toBeEnabled();
});
