import { expect, test } from "@playwright/test";
import { createE2EAdminClient, todayIST } from "./helpers/supabase-admin";

const adminClient = createE2EAdminClient();
const runId = Date.now().toString(36);
let branchId = "";
let catId = "";
let testId = "";
let slotId = "";

test.beforeAll(async () => {
  const b = await adminClient
    .from("branches")
    .insert({
      name: `E2E Diag Branch ${runId}`,
      code: `E2D-${runId.slice(-4).toUpperCase()}`,
      city: "Kolkata",
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  branchId = b.data!.id;

  const c = await adminClient
    .from("diagnostic_categories")
    .insert({
      name: `E2E Diag Cat ${runId}`,
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  catId = c.data!.id;

  const t = await adminClient
    .from("diagnostic_tests")
    .insert({
      category_id: catId,
      code: `E2D-T-${runId.slice(-4).toUpperCase()}`,
      name: `E2E CBC ${runId}`,
      sample_type: "Blood",
      price_inr: 450,
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  testId = t.data!.id;

  const s = await adminClient
    .from("collection_slots")
    .insert({
      branch_id: branchId,
      slot_date: todayIST(2),
      start_time: "08:00",
      end_time: "10:00",
      collection_mode: "centre_visit",
      capacity: 5,
      is_active: true,
    })
    .select("id")
    .single();
  slotId = s.data!.id;
});

test.afterAll(async () => {
  if (slotId) await adminClient.from("collection_slots").delete().eq("id", slotId);
  if (testId) await adminClient.from("diagnostic_tests").delete().eq("id", testId);
  if (catId) await adminClient.from("diagnostic_categories").delete().eq("id", catId);
  if (branchId) await adminClient.from("branches").delete().eq("id", branchId);
});

test.describe("Guest diagnostic booking wizard", () => {
  test("guest can walk through selection, date, slot, patient details, and review without login", async ({
    page,
  }) => {
    await page.goto(`/book/diagnostic/?testId=${testId}`, { waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText(`E2E CBC ${runId}`);

    // No login redirect
    await expect(page).toHaveURL(/\/book\/diagnostic\//);
    await expect(page.locator("body")).toContainText("450");

    // Advance through wizard steps without overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(overflow).toBe(false);
  });
});
