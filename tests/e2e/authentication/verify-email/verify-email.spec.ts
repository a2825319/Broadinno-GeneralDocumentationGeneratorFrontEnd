import { mockTurnstile } from "../../support/turnstile";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await mockTurnstile(page);
});

test.use({ storageState: { cookies: [], origins: [] } });

test("未驗證的帳號登入時能直接補寄，送出後顯示倒數", async ({ page }) => {
  const email = "pending@example.org";
  await page.route("**/api/membership/auth/login", (route) =>
    route.fulfill({
      status: 403,
      json: {
        success: false,
        error: { code: "EMAIL_VERIFICATION_REQUIRED", message: "請先驗證" },
      },
    }),
  );
  await page.route(
    "**/api/membership/auth/email-verification/request",
    (route) => {
      expect(route.request().postDataJSON()).toEqual({ email });
      return route.fulfill({
        json: { success: true, data: { accepted: true } },
      });
    },
  );
  await page.goto("/login");
  await page.locator("#login-account-input").fill(email);
  await page.locator("#login-password-input").fill("password1!");
  await page.locator("#login-submit-button").click();
  await page.getByRole("link", { name: /補寄驗證信/ }).click();
  await expect(page.getByLabel("註冊信箱")).toHaveValue(email);
  await page.getByRole("button", { name: "補寄驗證信" }).click();
  await expect(page.getByText(/已收到申請/)).toBeVisible();
  await expect(page.getByRole("button", { name: /秒後可補寄/ })).toBeDisabled();
});

test("失敗與過期連結可重新申請驗證，不顯示驗證碼", async ({ page }) => {
  const token = "f".repeat(64);
  await page.route(
    "**/api/membership/auth/email-verification/verify",
    (route) =>
      route.fulfill({
        status: 422,
        json: { success: false, error: { message: "驗證連結已過期" } },
      }),
  );
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto("/verify-email?delivery=failed");
  await expect(
    page.getByRole("heading", { name: "驗證信寄送失敗" }),
  ).toBeVisible();
  expect(
    await page.locator("main").evaluate((node) => node.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.goto("/verify-email#token=" + token);
  await expect(page.getByText("驗證連結已過期")).toBeVisible();
  expect(page.url()).not.toContain(token);
  await expect(page.getByText(token)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "補寄驗證信" })).toBeEnabled();
});
