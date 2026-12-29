import { mockTurnstile } from "../support/turnstile";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await mockTurnstile(page);
});

test.use({ storageState: { cookies: [], origins: [] } });

const usage = {
  plans: {
    FREE: { messages: 50, reports: 5 },
    PAID: { messages: 10000, reports: 1000 },
  },
  resetsAt: new Date(Date.now() + 3600000).toISOString(),
  upgradeRequestedAt: null,
  upgradeDeclinedAt: null,
};

const user = {
  id: "pricing-member",
  username: "member",
  displayName: "方案測試",
  email: "member@example.org",
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/report-generator/plans", (route) =>
    route.fulfill({ json: { plans: usage.plans } }),
  );
});

async function signIn(page: Page) {
  await page.addInitScript((account) => {
    localStorage.setItem("membership.accessToken", "test-access");
    localStorage.setItem("membership.user", JSON.stringify(account));
  }, user);
  await page.route("**/api/workspace?*", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: { features: { reports: true }, roleNames: [] },
      },
    }),
  );
  await page.route("**/api/membership/auth/me", (route) =>
    route.fulfill({ json: { success: true, data: user } }),
  );
  await page.route("**/api/membership/rbac/me/permissions", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: { permissions: ["report-generator.create"] },
      },
    }),
  );
}

test("未登入只能比較會員方案，直接進入產生器會轉到登入頁", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  const privateRequests: string[] = [];
  await page.route("**/api/report-generator/**", (route) => {
    const request = route.request();
    expect(request.headers()["x-report-guest"]).toBeUndefined();
    if (request.url().endsWith("/plans")) return route.fallback();
    privateRequests.push(request.url());
    return route.fulfill({ status: 401 });
  });
  await page.goto("/pricing");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "登入" })).toBeVisible();
  await expect(
    header.getByRole("navigation", { name: "主要導覽" }),
  ).toHaveCount(0);
  await expect(page.getByText("10,000", { exact: true })).toBeVisible();
  await expect(page.getByText("1,000", { exact: true })).toBeVisible();
  await expect(page.getByText("50", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "免費註冊" })).toBeVisible();
  await expect(page.getByText(/試用|今日剩餘額度/)).toHaveCount(0);
  await page.goto("/report-generator?new=1");
  await expect(page).toHaveURL(/\/login\?next=%2Freport-generator%3Fnew%3D1$/);
  await expect(page.getByText(/試用/)).toHaveCount(0);
  await expect(page.locator("#report-message")).toHaveCount(0);
  expect(privateRequests).toEqual([]);
  expect(
    await page.evaluate(() => localStorage.getItem("report.guest")),
  ).toBeNull();
});

test("會員對話用完後無法透過 Enter 或按鈕送出", async ({ page }) => {
  await signIn(page);
  let requests = 0;
  await page.route("**/api/report-generator/**", (route) => {
    const request = route.request();
    expect(request.headers().authorization).toBe("Bearer test-access");
    if (request.url().endsWith("/usage")) {
      return route.fulfill({
        json: {
          ...usage,
          plan: "FREE",
          remaining: { messages: 0, reports: 5 },
        },
      });
    }
    if (request.method() === "POST") requests++;
    return route.fulfill({ json: [] });
  });
  await page.goto("/report-generator");
  await expect(page.getByText(/對話已用完/)).toBeVisible();
  const input = page.locator("#report-message");
  await input.fill("修改計畫");
  await input.press("Enter");
  await expect(page.getByRole("button", { name: "傳送" })).toBeDisabled();
  expect(requests).toBe(0);
});

test("申請送出後仍為 FREE，管理員核准後才套用付費額度", async ({ page }) => {
  await signIn(page);
  let requests = 0;
  let approved = false;
  await page.route("**/api/report-generator/usage", (route) =>
    route.fulfill({
      json: {
        ...usage,
        plan: approved ? "PAID" : "FREE",
        remaining: approved
          ? { messages: 9999, reports: 999 }
          : { messages: 49, reports: 4 },
        upgradeRequestedAt:
          requests && !approved ? new Date().toISOString() : null,
      },
    }),
  );
  await page.route("**/api/report-generator/upgrade-request", (route) => {
    requests++;
    return route.fulfill({
      json: { upgradeRequestedAt: new Date().toISOString() },
    });
  });
  await page.goto("/pricing");
  const apply = page.getByRole("button", { name: "申請升級付費會員" });
  await apply.click();
  await page.getByRole("button", { name: "取消" }).click();
  expect(requests).toBe(0);
  await apply.click();
  await page.getByRole("button", { name: "確認送出申請" }).click();
  await expect(page.getByText(/申請審核中，核准前/)).toBeVisible();
  await expect(apply).toHaveCount(0);
  expect(requests).toBe(1);
  approved = true;
  await page.getByRole("button", { name: "重新整理額度" }).click();
  await expect(page.getByText("9,999", { exact: true })).toBeVisible();
  await expect(page.getByText("999", { exact: true })).toBeVisible();
});

test("方案頁登入後依權限顯示主導覽，登出後回到訪客導覽", async ({ page }) => {
  let reports = true;
  await page.route("**/api/membership/auth/login", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          user,
          accessToken: "test-access",
          refreshToken: "test-refresh",
        },
      },
    }),
  );
  await page.route("**/api/membership/auth/logout", (route) =>
    route.fulfill({ json: { success: true, data: { loggedOut: true } } }),
  );
  await page.route("**/api/workspace?*", (route) =>
    route.fulfill({
      json: { success: true, data: { features: { reports }, roleNames: [] } },
    }),
  );
  await page.route("**/api/report-generator/usage", (route) => {
    const plan = "FREE";
    return route.fulfill({
      json: { ...usage, plan, remaining: usage.plans[plan] },
    });
  });

  const header = page.getByRole("banner");
  const login = header.getByRole("link", { name: "登入", exact: true });
  const workspace = header.getByRole("link", { name: "工作台" });
  const generator = header.getByRole("link", { name: "跨領域報告產生器" });
  await page.goto("/pricing");
  await expect(login).toBeVisible();
  await expect(workspace).toHaveCount(0);
  await expect(generator).toHaveCount(0);
  await login.click();
  await page.locator("#login-account-input").fill(user.username);
  await page.locator("#login-password-input").fill("test-password");
  await page.locator("#login-submit-button").click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(workspace).toBeVisible();
  await expect(generator).toBeVisible();

  reports = false;
  await page.reload();
  await expect(workspace).toBeVisible();
  await expect(generator).toHaveCount(0);
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("button")).toHaveCount(0);
  await expect(footer.getByRole("link")).toHaveCount(2);
  await header.getByRole("button", { name: /目前登入帳號/ }).click();
  await page.getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "方案與費用" })
    .click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(login).toBeVisible();
  await expect(workspace).toHaveCount(0);
  await expect(generator).toHaveCount(0);
});

test("各頁統一頁首，頁尾只保留方案與費用及另開視窗的聯絡我們", async ({
  page,
}) => {
  const header = page.getByRole("banner");
  const footer = page.getByRole("contentinfo");
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: width > 600 ? 900 : 568 });
    let expected: {
      x: number;
      y: number;
      width: number;
      height: number;
    } | null = null;
    for (const path of [
      "/pricing",
      "/login?next=%2Fpricing",
      "/register?next=%2Fpricing",
    ]) {
      await page.goto(path);
      await expect(
        header.getByRole("link", {
          name: path.startsWith("/login") ? "註冊" : "登入",
        }),
      ).toBeVisible();
      const logo = await header
        .getByRole("link", { name: "通用報告平台" })
        .boundingBox();
      expected ??= logo;
      expect(logo).toEqual(expected);
      await expect(
        header.getByRole("link", { name: /方案與費用|聯絡我們/ }),
      ).toHaveCount(0);
      await expect(
        footer.getByRole("link", { name: "方案與費用" }),
      ).toHaveAttribute("href", "/pricing");
      const contact = footer.getByRole("link", { name: "聯絡我們" });
      await expect(contact).toHaveAttribute(
        "href",
        "https://www.aitc.com.tw/tw/contact/index.aspx",
      );
      await expect(contact).toHaveAttribute("target", "_blank");
      await expect(contact).toHaveAttribute("rel", /noopener/);
      await expect(contact).toBeInViewport({ ratio: 1 });
      await expect(footer.getByRole("link")).toHaveCount(2);
      await expect(footer.getByRole("button")).toHaveCount(0);
      await expect(footer).not.toContainText("網站地圖");
      await expect(
        header.getByRole("link", {
          name: path.startsWith("/login") ? "註冊" : "登入",
        }),
      ).toHaveAttribute(
        "href",
        path.startsWith("/login")
          ? "/register?next=%2Fpricing"
          : "/login?next=%2Fpricing",
      );
    }
  }
});

test("管理員在小螢幕可從頁首返回工作台，頁尾只顯示兩個連結", async ({
  page,
}) => {
  await signIn(page);
  const features = {
    reports: true,
    chat: true,
    expertKnowledge: true,
    warehouse: true,
    administrationPath: "/membership/dashboard",
  };
  await page.route("**/api/workspace?*", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          features,
          roleNames: ["管理員"],
          recentWork: [],
          hasMore: false,
        },
      },
    }),
  );
  await page.route("**/api/report-generator/usage", (route) =>
    route.fulfill({
      json: { ...usage, plan: "FREE", remaining: usage.plans.FREE },
    }),
  );
  const header = page.getByRole("banner");
  const footer = page.getByRole("contentinfo");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/pricing");
  await expect(header.getByRole("link", { name: "系統管理" })).toBeVisible();
  await expect(footer.getByRole("button")).toHaveCount(0);
  await expect(footer.getByRole("link")).toHaveCount(2);
  for (const link of await footer.getByRole("link").all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
    await link.click({ trial: true });
  }
  await header.getByRole("link", { name: "工作台" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.setViewportSize({ width: 1440, height: 900 });
  const nav = header.getByRole("navigation", { name: "主要導覽" });
  await expect(nav).toBeVisible();
  const homeNav = await nav.boundingBox();
  const homeBrand = await header
    .getByRole("link", { name: "通用報告平台" })
    .boundingBox();
  await footer.getByRole("link", { name: "方案與費用" }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  expect(await nav.boundingBox()).toEqual(homeNav);
  expect(
    await header.getByRole("link", { name: "通用報告平台" }).boundingBox(),
  ).toEqual(homeBrand);
});
