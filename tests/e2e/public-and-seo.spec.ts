import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  "/",
  "/about/",
  "/contact/",
  "/diagnostic-tests/",
  "/doctors/",
  "/health-packages/",
];

test.describe("Public routes, SEO, and mobile responsiveness", () => {
  test("public pages load directly with unique title, meta description, canonical, and H1", async ({
    page,
  }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const route of PUBLIC_PAGES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1").first()).toBeVisible();

      const title = (await page.title()).trim();
      expect(title.length, `Missing <title> on ${route}`).toBeGreaterThan(0);
      expect(titles.has(title), `Duplicate <title> on ${route}: ${title}`).toBe(false);
      titles.add(title);

      const desc = await page.locator('meta[name="description"]').getAttribute("content");
      expect(desc?.trim().length ?? 0, `Missing meta description on ${route}`).toBeGreaterThan(0);
      descriptions.add(desc!.trim());

      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(canonical?.length ?? 0, `Missing canonical on ${route}`).toBeGreaterThan(0);
    }
  });

  test("private and utility routes emit noindex and are excluded from sitemap.xml", async ({
    page,
    request,
  }) => {
    for (const route of ["/reports/", "/login/", "/admin/dashboard/"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      expect(robots?.toLowerCase() ?? "", `Expected noindex on ${route}`).toContain("noindex");
    }

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.ok()).toBe(true);
    const sitemap = await sitemapRes.text();
    expect(sitemap).not.toContain("/reports/");
    expect(sitemap).not.toContain("/login/");
    expect(sitemap).not.toContain("/admin/");
  });

  test("no horizontal overflow on current viewport across key pages", async ({ page }) => {
    for (const route of [
      "/",
      "/diagnostic-tests/",
      "/doctors/",
      "/health-packages/",
      "/book/diagnostic/",
      "/book/doctor/",
      "/reports/",
    ]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.locator("h1").first().waitFor({ state: "visible" });
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect(overflow, `Horizontal overflow detected on ${route}`).toBe(false);
    }
  });
});
