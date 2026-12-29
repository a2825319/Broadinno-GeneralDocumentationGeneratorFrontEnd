import { mockTurnstile } from "../../support/turnstile";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await mockTurnstile(page);
});

test.use({ storageState: { cookies: [], origins: [] } });

const endpoint = "**/api/membership/auth/register";

test("必填欄位、信箱格式、密碼條件與確認密碼會在送出前檢查", async ({
  page,
}) => {
  let requests = 0;
  await page.route(endpoint, (route) => {
    requests++;
    return route.abort();
  });
  await page.setViewportSize({ width: 375, height: 710 });
  await page.goto("/register");
  const form = page.locator("form");
  const submit = form.getByRole("button", { name: "建立帳號" });
  await expect(form.getByText("必填", { exact: true })).toHaveCount(4);
  await expect(form.locator("input[required]")).toHaveCount(4);
  await submit.click();
  await expect(form.getByRole("alert")).toHaveCount(4);
  const email = form.getByLabel("電子信箱");
  await expect(email).toBeFocused();
  await email.fill("bad..name@example.org");
  await expect(form.getByText(/請輸入有效的電子信箱/)).toBeVisible();
  await email.fill("name@example.org");
  const name = form.getByLabel("顯示名稱");
  await name.fill("   ");
  await expect(form.getByText("請輸入顯示名稱。")).toBeVisible();
  await name.fill("測試會員");
  const password = form.locator('[name="password"]');
  const confirmation = form.locator('[name="confirmPassword"]');
  for (const invalid of [
    "a1!abcd",
    "a1!" + "a".repeat(14),
    "abcdefg1",
    "abcdefg!",
    "1234567!",
    "abc 123!",
    "abc123中文",
  ]) {
    await password.fill(invalid);
    await confirmation.fill(invalid);
    await submit.click();
    await expect(password).toHaveAttribute("aria-invalid", "true");
    await expect(password).toBeFocused();
  }
  await password.fill("abc1234!");
  await expect(form.getByText("已符合", { exact: true })).toHaveCount(4);
  await expect(form.getByText("兩次輸入的密碼不一致。")).toBeVisible();
  await confirmation.fill("abc1234!");
  await expect(form.getByRole("alert")).toHaveCount(0);
  await password.fill("abc1234?");
  await submit.click();
  await expect(confirmation).toBeFocused();
  expect(requests).toBe(0);
});

test("信箱重複可修正，註冊後引導收信，驗證成功後登入頁保留信箱與目的地", async ({
  page,
}) => {
  const requests: unknown[] = [];
  await page.route(endpoint, async (route) => {
    const payload = route.request().postDataJSON();
    requests.push(payload);
    if (requests.length === 1) {
      await route.fulfill({
        status: 409,
        json: { success: false, error: { message: "此電子信箱已被使用。" } },
      });
      return;
    }
    await route.fulfill({
      status: 201,
      json: {
        success: true,
        data: { username: payload.email.toLowerCase(), verificationSent: true },
      },
    });
  });
  await page.goto("/register?next=%2Freport-generator");
  const email = page.getByLabel("電子信箱");
  const submit = page.getByRole("button", { name: "建立帳號" });
  const password = "a".repeat(14) + "1_";
  await email.fill("existing@example.org");
  await page.getByLabel("顯示名稱").fill(" 測試會員 ");
  await page.locator('[name="password"]').fill(password);
  await page.locator('[name="confirmPassword"]').fill(password);
  await submit.click();
  await expect(page.getByText("此電子信箱已被使用。")).toBeVisible();
  await expect(email).toBeFocused();
  await email.fill("New+Member@Example.org");
  await submit.click();
  await expect(
    page.getByRole("heading", { name: "請查看註冊信" }),
  ).toBeVisible();
  await expect(page.getByLabel("註冊信箱")).toHaveValue(
    "new+member@example.org",
  );
  const token = "a".repeat(64);
  let calls = 0;
  await page.route(
    "**/api/membership/auth/email-verification/verify",
    async (route) => {
      calls++;
      expect(route.request().postDataJSON()).toEqual({ token });
      await route.fulfill({
        json: { success: true, data: { verified: true } },
      });
    },
  );
  await page.goto("/verify-email?next=%2Freport-generator#token=" + token);
  await expect(
    page.getByRole("heading", { name: "信箱驗證完成" }),
  ).toBeVisible();
  expect(page.url()).not.toContain(token);
  expect(calls).toBe(1);
  await page.getByRole("link", { name: "前往登入" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Freport-generator/);
  await expect(page.locator("#login-account-input")).toHaveValue(
    "new+member@example.org",
  );
  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({ turnstileToken: "register-1" });
  expect(requests[1]).toEqual({
    turnstileToken: "register-2",
    email: "New+Member@Example.org",
    displayName: "測試會員",
    password,
  });
});
