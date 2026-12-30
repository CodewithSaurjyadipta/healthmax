import { expect, test } from "@playwright/test";
import {
  createE2EAdminClient,
  createEphemeralAdmin,
  deleteEphemeralAdmin,
  todayIST,
  type EphemeralAdmin,
} from "./helpers/supabase-admin";

const adminClient = createE2EAdminClient();
const runId = Date.now().toString(36);
let adminUser: EphemeralAdmin;
let branchId = "";
let catId = "";
let testId = "";
let slotId = "";
let bookingId = "";
let bookingRef = "";
let patientId = "";

test.beforeAll(async () => {
  adminUser = await createEphemeralAdmin(adminClient, "reports", true);

  const b = await adminClient
    .from("branches")
    .insert({
      name: `E2E Rpt Branch ${runId}`,
      code: `E2R-${runId.slice(-4).toUpperCase()}`,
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
      name: `E2E Rpt Cat ${runId}`,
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
      code: `E2R-T-${runId.slice(-4).toUpperCase()}`,
      name: `E2E Rpt CBC ${runId}`,
      sample_type: "Blood",
      price_inr: 400,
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
      slot_date: todayIST(1),
      start_time: "08:00",
      end_time: "10:00",
      collection_mode: "centre_visit",
      capacity: 5,
      is_active: true,
    })
    .select("id")
    .single();
  slotId = s.data!.id;

  const res = await adminClient.rpc("create_guest_diagnostic_booking_v2", {
    p_idempotency_key: crypto.randomUUID(),
    p_branch_id: branchId,
    p_collection_slot_id: slotId,
    p_collection_mode: "centre_visit",
    p_full_name: `Rpt Patient ${runId}`,
    p_phone: "9876543210",
    p_email: `rpt-${runId}@healthmax.test`,
    p_test_ids: [testId],
    p_package_ids: [],
  });
  bookingRef = (res.data as { booking_ref: string }).booking_ref;
  const row = await adminClient
    .from("diagnostic_bookings")
    .select("id, patient_id")
    .eq("booking_ref", bookingRef)
    .single();
  bookingId = row.data!.id;
  patientId = row.data!.patient_id;
});

test.afterAll(async () => {
  if (bookingId) {
    await adminClient.from("report_access_challenges").delete().eq("diagnostic_booking_id", bookingId);
    const reports = await adminClient
      .from("reports")
      .select("id, stored_file_id")
      .eq("diagnostic_booking_id", bookingId);
    for (const r of reports.data ?? []) {
      await adminClient.from("reports").delete().eq("id", r.id);
      if (r.stored_file_id) {
        const sf = await adminClient
          .from("stored_files")
          .select("object_path")
          .eq("id", r.stored_file_id)
          .maybeSingle();
        if (sf.data?.object_path) {
          await adminClient.storage.from("diagnostic-reports").remove([sf.data.object_path]);
        }
        await adminClient.from("stored_files").delete().eq("id", r.stored_file_id);
      }
    }
    await adminClient.from("lab_samples").delete().eq("diagnostic_booking_id", bookingId);
    await adminClient.from("diagnostic_booking_items").delete().eq("diagnostic_booking_id", bookingId);
    await adminClient.from("guest_booking_idempotency").delete().eq("booking_id", bookingId);
    await adminClient.from("audit_logs").delete().eq("entity_id", bookingId);
    await adminClient.from("diagnostic_bookings").delete().eq("id", bookingId);
  }
  if (patientId) await adminClient.from("patients").delete().eq("id", patientId);
  if (slotId) await adminClient.from("collection_slots").delete().eq("id", slotId);
  if (testId) await adminClient.from("diagnostic_tests").delete().eq("id", testId);
  if (catId) await adminClient.from("diagnostic_categories").delete().eq("id", catId);
  if (branchId) await adminClient.from("branches").delete().eq("id", branchId);
  if (adminUser) await deleteEphemeralAdmin(adminClient, adminUser.id);
});

test.describe("Admin report upload & release + guest portal verification", () => {
  test("admin uploads private PDF and releases it; /reports/ enforces verification UI", async ({
    page,
  }) => {
    // Public /reports/ requires booking ref + contact + verification challenge
    await page.goto("/reports/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText(/Download Your Released Reports/i);
    await expect(page.getByLabel(/booking reference/i)).toBeVisible();
    await expect(page.getByLabel(/phone number or email/i)).toBeVisible();

    // Admin login & open /admin/reports/
    await page.goto("/login/", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).fill(adminUser.email);
    await page.getByLabel(/password/i).fill(adminUser.password);
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard\/?$/);

    await page.goto("/admin/reports/", { waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText(bookingRef);

    // Upload a tiny valid PDF privately via Storage + admin RPC UI
    await page.getByRole("button", { name: /^upload$/i }).first().click();
    await page.getByLabel(/report title/i).fill(`E2E CBC Report ${runId}`);
    const pdfBuffer = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
    await page.locator('input[type="file"]').setInputFiles({
      name: "e2e-report.pdf",
      mimeType: "application/pdf",
      buffer: pdfBuffer,
    });
    await page.getByRole("button", { name: /upload privately/i }).click();
    await expect(page.locator("body")).toContainText(`E2E CBC Report ${runId}`);

    // Release with explicit ConfirmDialog
    await page.getByRole("button", { name: /release/i }).first().click();
    await page.getByRole("button", { name: /approve & release/i }).click();
    await expect(page.locator("body")).toContainText(/released/i);
  });
});
