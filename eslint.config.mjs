import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "node_modules/**",
    "playwright-report/**",
    "test-results/**",
    "supabase/functions/**",
    "homepage_desktop/**",
    "homepage_mobile/**",
    "diagnostic_tests/**",
    "diagnostic_test_details/**",
    "doctors_listing/**",
    "doctor_profile/**",
    "about_us/**",
    "contact_us/**",
    "diagnostic_test_booking/**",
    "diagnostic_test_booking_mobile/**",
    "doctor_appointment_booking/**",
    "doctor_appointment_booking_mobile/**",
    "admin_login/**",
    "admin_panel/**",
    "download_lab_reports/**",
    "download_lab_reports_mobile/**",
    "lab_reports_list_mobile_tablet/**",
    ".gravitas/**",
  ]),
]);

export default eslintConfig;
