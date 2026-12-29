import { mockTurnstile } from "./support/turnstile";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await mockTurnstile(page);
});

test.use({ storageState: { cookies: [], origins: [] } });

const member = {
  id: "member-1",
  username: "lin",
  displayName: "林子安",
  email: "lin@example.org",
  status: "ACTIVE",
  emailVerifiedAt: "2026-12-14T16:30:00Z",
};

async function signIn(page: Page) {
  await page.addInitScript((user) => {
    localStorage.setItem("membership.accessToken", "test-token");
    localStorage.setItem("membership.user", JSON.stringify(user));
  }, member);
  await page.route("**/api/membership/auth/me", (route) =>
    route.fulfill({ json: { success: true, data: member } }),
  );
  await page.route("**/api/workspace?*", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          features: { chat: false, reports: true, administrationPath: null },
          roleNames: ["自助註冊會員"],
          recentWork: [],
          hasMore: false,
        },
      },
    }),
  );
}

test("工作台與帳號選單都提供個人資料，會員可查詢今日與近七天用量", async ({ page }) => {
  await signIn(page);
  let used = 2;
  await page.route("**/api/membership/auth/profile", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          ...member,
          emailVerificationRequired: true,
          createdAt: "2026-12-14T16:00:00Z",
          lastLoginAt: "2026-12-28T03:04:00Z",
          plan: "FREE",
          limits: { messages: 50, reports: 5 },
          remaining: { messages: 50 - used, reports: 0 },
          upgradeRequestedAt: null,
          resetsAt: new Date(Date.now() + 3600000).toISOString(),
          history: Array.from({ length: 7 }, (_, i) => ({
            day: "2026-12-" + (22 + i),
            messages: i === 6 ? used : 1,
            reports: i === 6 ? 5 : 0,
          })),
        },
      },
    }),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("main a[href='/profile']")).toBeVisible();
  const banner = page.getByRole("region", { name: "通用報告平台" });
  await expect(banner).toBeVisible();
  const bounds = await banner.boundingBox();
  expect(bounds!.width).toBeLessThanOrEqual(1080);
  expect(bounds!.x + bounds!.width / 2).toBeCloseTo(720, 0);
  await page.getByRole("button", { name: /目前登入帳號/ }).click();
  await page.getByRole("link", { name: "個人資料", exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
  const account = page.getByRole("region", { name: "帳號資料" });
  await expect(account).toContainText(member.email);
  await expect(account).toContainText("自助註冊會員");
  await expect(account).toContainText("2026/12/15");
  const quota = page.getByRole("region", { name: "今日額度" });
  await expect(quota).toContainText("剩餘 48 次");
  await expect(quota).toContainText("剩餘 0 次");
  const history = page.getByRole("region", { name: "近 7 天用量" });
  await expect(history.getByRole("listitem")).toHaveCount(7);
  await expect(history).toContainText("對話修改共 8 次");
  await page.setViewportSize({ width: 375, height: 812 });
  await history.getByRole("button", { name: "產生報告" }).click();
  await expect(history).toContainText("產生報告共 5 次");
  expect(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  used = 3;
  await page.getByRole("button", { name: "重新整理", exact: true }).click();
  await expect(quota).toContainText("剩餘 47 次");
  await expect(history).toContainText("產生報告共 5 次");
});

test("未登入時導回登入頁並保留個人資料網址", async ({ page }) => {
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login\?next=%2Fprofile/);
});
