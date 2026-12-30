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
let specId = "";
let docId = "";
let sessionId = "";
let createdApptId = "";

test.beforeAll(async () => {
  adminUser = await createEphemeralAdmin(adminClient, "doc-queue", true);

  const b = await adminClient
    .from("branches")
    .insert({
      name: `E2E Doc Branch ${runId}`,
      code: `E2Q-${runId.slice(-4).toUpperCase()}`,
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
      name: `E2E Doc Spec ${runId}`,
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  specId = s.data!.id;

  const d = await adminClient
    .from("doctors")
    .insert({
      full_name: `Dr. Queue ${runId}`,
      speciality_id: specId,
      consultation_fee_inr: 600,
      is_active: true,
      is_published: true,
    })
    .select("id")
    .single();
  docId = d.data!.id;

  await adminClient
    .from("doctor_branch_assignments")
    .insert({ doctor_id: docId, branch_id: branchId, is_active: true });

  const sess = await adminClient
    .from("doctor_sessions")
    .insert({
      doctor_id: docId,
      branch_id: branchId,
      session_date: todayIST(0),
      start_time: "17:00",
      max_bookings: 10,
      status: "scheduled",
    })
    .select("id")
    .single();
  sessionId = sess.data!.id;

  // Seed one ephemeral booking to exercise the Admin Queue Register UI
  const bookRes = await adminClient.rpc("create_guest_doctor_booking", {
    p_idempotency_key: crypto.randomUUID(),
    p_session_id: sessionId,
    p_full_name: `Queue Patient ${runId}`,
    p_phone: "9876543210",
  });
  const ref = (bookRes.data as { appointment_ref: string }).appointment_ref;
  const apptRow = await adminClient
    .from("doctor_appointments")
    .select("id")
    .eq("appointment_ref", ref)
    .single();
  createdApptId = apptRow.data!.id;
});

test.afterAll(async () => {
  if (createdApptId) {
    await adminClient.from("doctor_booking_idempotency").delete().eq("appointment_id", createdApptId);
    const appt = await adminClient
      .from("doctor_appointments")
      .select("patient_id")
      .eq("id", createdApptId)
      .maybeSingle();
    await adminClient.from("doctor_appointments").delete().eq("id", createdApptId);
    if (appt.data?.patient_id) {
      await adminClient.from("patients").delete().eq("id", appt.data.patient_id);
    }
  }
  if (sessionId) await adminClient.from("doctor_sessions").delete().eq("id", sessionId);
  if (docId) {
    await adminClient.from("doctor_branch_assignments").delete().eq("doctor_id", docId);
    await adminClient.from("doctors").delete().eq("id", docId);
  }
  if (specId) await adminClient.from("specialities").delete().eq("id", specId);
  if (branchId) await adminClient.from("branches").delete().eq("id", branchId);
  if (adminUser) await deleteEphemeralAdmin(adminClient, adminUser.id);
});

test.describe("Session-based doctor booking & admin queue", () => {
  test("guest can view newly created doctor's session on /book/doctor/?doctorId=UUID", async ({
    page,
  }) => {
    await page.goto(`/book/doctor/?doctorId=${docId}`, { waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText(`Dr. Queue ${runId}`);
    await expect(page.locator("body")).toContainText(/session starts 5:00 pm/i);
    await expect(page.locator("body")).toContainText(/9 available/i);
  });

  test("admin confirms arrival, verifies payment, and issues atomic serial number in UI", async ({
    page,
  }) => {
    await page.goto("/login/", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).fill(adminUser.email);
    await page.getByLabel(/password/i).fill(adminUser.password);
    await page.getByRole("button", { name: /sign in|log in/i }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard\/?$/);

    await page.goto("/admin/appointments/", { waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText(`Queue Patient ${runId}`);

    // Issue Serial MUST be disabled before arrival & payment
    const issueBtn = page.getByRole("button", { name: /issue serial/i }).first();
    await expect(issueBtn).toBeDisabled();

    // Confirm Arrival
    await page.getByRole("button", { name: /^arrive$/i }).first().click();
    await expect(page.locator("body")).toContainText(/awaiting payment/i);

    // Verify Payment
    await page.getByRole("button", { name: /verify paid/i }).first().click();
    await page.getByRole("button", { name: /mark paid/i }).click();
    await expect(page.locator("body")).toContainText(/paid/i);

    // Issue Serial now enabled -> issues #1
    await expect(issueBtn).toBeEnabled();
    await issueBtn.click();
    await expect(page.locator("body")).toContainText("#1");
    await expect(page.locator("body")).toContainText(/waiting/i);
  });
});
