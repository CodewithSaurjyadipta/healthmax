import { expect, test } from "@playwright/test";
import {
  createE2EAdminClient,
  createEphemeralAdmin,
  deleteEphemeralAdmin,
  type EphemeralAdmin,
} from "./helpers/supabase-admin";

const adminClient = createE2EAdminClient();
let activeAdmin: EphemeralAdmin;
let inactiveAdmin: EphemeralAdmin;

test.beforeAll(async () => {
  activeAdmin = await createEphemeralAdmin(adminClient, "auth-ok", true);
  inactiveAdmin = await createEphemeralAdmin(adminClient, "auth-off", false);
});

test.afterAll(async () => {
  if (activeAdmin) await deleteEphemeralAdmin(adminClient, activeAdmin.id);
  if (inactiveAdmin) await deleteEphemeralAdmin(adminClient, inactiveAdmin.id);
});

test.describe("Admin-only authentication & access guards", () => {
  test("unauthenticated visit to /admin/dashboard/ redirects to /login/", async ({ page }) => {
    await page.goto("/admin/dashboard/", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login\/?(?:\?.*)?$/);
  });

  test("/register/ displays disabled public registration notice", async ({ page }) => {
    await page.goto("/register/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText(/disabled|admin|unavailable|not available/i);
  });

  test("invalid credentials show error without redirecting", async ({ page }) => {
    await page.goto("/login/", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).fill(activeAdmin.email);
    await page.getByLabel(/password/i).fill("WrongPassword!999");
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("deactivated admin is rejected on login", async ({ page }) => {
    await page.goto("/login/", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).fill(inactiveAdmin.email);
    await page.getByLabel(/password/i).fill(inactiveAdmin.password);
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("active admin logs in, persists session across reload, and logs out", async ({ page }) => {
    await page.goto("/login/", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).fill(activeAdmin.email);
    await page.getByLabel(/password/i).fill(activeAdmin.password);
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    await expect(page).toHaveURL(/\/admin\/dashboard\/?$/);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/admin\/dashboard\/?$/);

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login\/?(?:\?.*)?$/);

    await page.goto("/admin/dashboard/", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login\/?(?:\?.*)?$/);
  });
});
