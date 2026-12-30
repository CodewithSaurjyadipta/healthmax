import { expect, test } from "@playwright/test";
import {
  createE2EAdminClient,
  createEphemeralAdmin,
  deleteEphemeralAdmin,
  type EphemeralAdmin,
} from "./helpers/supabase-admin";

const adminClient = createE2EAdminClient();
const runId = Date.now().toString(36);
let adminUser: EphemeralAdmin;
let branchId = "";
let specId = "";
let docId = "";
let catId = "";
let testId = "";

test.beforeAll(async () => {
  adminUser = await createEphemeralAdmin(adminClient, "crud", true);

  const b = await adminClient
    .from("branches")
    .insert({
      name: `E2E Branch ${runId}`,
      code: `E2E-${runId.slice(-4).toUpperCase()}`,
      city: "Kolkata",
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  branchId = b.data!.id;

  const s = await adminClient
    .from("specialities")
    .insert({
      name: `E2E Speciality ${runId}`,
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  specId = s.data!.id;

  const d = await adminClient
    .from("doctors")
    .insert({
      full_name: `Dr. E2E ${runId}`,
      speciality_id: specId,
      consultation_fee_inr: 650,
      is_active: true,
      is_published: false,
    })
    .select("id")
    .single();
  docId = d.data!.id;
  await adminClient
    .from("doctor_branch_assignments")
    .insert({ doctor_id: docId, branch_id: branchId, is_active: true });

  const c = await adminClient
    .from("diagnostic_categories")
    .insert({
      name: `E2E Cat ${runId}`,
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
      code: `E2E-T-${runId.slice(-4).toUpperCase()}`,
      name: `E2E Lipid ${runId}`,
      sample_type: "Blood",
      price_inr: 550,
      is_active: true,
      is_published: false,
    })
    .select("id")
    .single();
  testId = t.data!.id;
});

test.afterAll(async () => {
  if (testId) await adminClient.from("diagnostic_tests").delete().eq("id", testId);
  if (catId) await adminClient.from("diagnostic_categories").delete().eq("id", catId);
  if (docId) {
    await adminClient.from("doctor_branch_assignments").delete().eq("doctor_id", docId);
    await adminClient.from("doctors").delete().eq("id", docId);
  }
  if (specId) await adminClient.from("specialities").delete().eq("id", specId);
  if (branchId) await adminClient.from("branches").delete().eq("id", branchId);
  if (adminUser) await deleteEphemeralAdmin(adminClient, adminUser.id);
});

test.describe("Publishing visibility for doctors and diagnostic tests", () => {
  test("unpublished records stay hidden; published records appear immediately with required CTAs", async ({
    page,
  }) => {
    await page.goto("/doctors/", { waitUntil: "networkidle" });
    await expect(page.locator("body")).not.toContainText(`Dr. E2E ${runId}`);

    await page.goto("/diagnostic-tests/", { waitUntil: "networkidle" });
    await expect(page.locator("body")).not.toContainText(`E2E Lipid ${runId}`);

    // Publish both via admin Supabase client (RLS enforced for anon)
    await adminClient.from("doctors").update({ is_published: true }).eq("id", docId);
    await adminClient.from("diagnostic_tests").update({ is_published: true }).eq("id", testId);

    await page.goto("/doctors/", { waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText(`Dr. E2E ${runId}`);
    await expect(page.getByRole("link", { name: /view profile/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /book appointment/i }).first()).toBeVisible();

    await page.goto("/diagnostic-tests/", { waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText(`E2E Lipid ${runId}`);
  });
});
