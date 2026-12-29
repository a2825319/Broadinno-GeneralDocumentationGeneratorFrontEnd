import { mockTurnstile } from "../support/turnstile";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await mockTurnstile(page);
});

test.use({ storageState: { cookies: [], origins: [] } });

for (const mode of ["login", "register"] as const) {
  test(`${mode} 插圖與表單保持指定方向，手機版無水平溢位`, async ({ page }) => {
    await page.goto(`/${mode}?next=%2Fpricing`);
    const art = page.locator("main img");
    await expect(art).toHaveAttribute(
      "src",
      `/images/${mode}-illustration.webp`,
    );
    await art.evaluate((image: HTMLImageElement) => image.decode());
    for (const width of [1280, 768, 375]) {
      await page.setViewportSize({ width, height: 800 });
      const image = await art.boundingBox();
      const target = await page
        .locator(width >= 768 ? "form" : "h1")
        .boundingBox();
      if (!image || !target) throw new Error("插圖或表單未顯示");
      if (mode === "login") {
        expect(image.x).toBeGreaterThanOrEqual(target.x + target.width - 1);
      } else {
        expect(target.x).toBeGreaterThanOrEqual(image.x + image.width - 1);
      }
      expect(
        await page.locator("main").evaluate((node) => node.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }

    if (mode === "login") {
      await page.getByRole("button", { name: "顯示密碼" }).click();
      await expect(page.locator("#login-password-input")).toHaveAttribute(
        "type",
        "text",
      );
      await expect(page.getByText("立即註冊")).toHaveAttribute(
        "href",
        "/register?next=%2Fpricing",
      );
    } else {
      await expect(page.getByText("返回登入")).toHaveAttribute(
        "href",
        "/login?next=%2Fpricing",
      );
    }
  });
}
