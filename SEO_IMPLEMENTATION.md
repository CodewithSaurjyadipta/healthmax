# HEALTH MAX — SEO, Local Search Visibility & Performance Architecture

> **Integrity Rule:** Never invent business locations, addresses, phone numbers, coordinates, opening hours, doctor qualifications, ratings, reviews, certifications, or unsupported medical claims. All unverified values remain clearly marked placeholders until verified against official business records and Google Business Profile.

---

## 1. SEO Architecture (Next.js App Router + Static Export)

- **Hosting:** Cloudflare Pages Free (`output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`).
- **Metadata API:**
  - Fixed public routes export static `metadata` built via `createPageMetadata()` (`src/lib/seo/metadata.ts`).
  - Dynamic detail routes (`/diagnostic-tests/[slug]`, `/doctors/[slug]`, `/health-packages/[slug]`) will use `generateStaticParams()` + `generateMetadata()` in Phase 3 to emit full static HTML for published records only.
  - Private routes (`(auth)/`, `book/`, `patient/`, `admin/`, `reception/`, `doctor/`, `lab/`) export `NO_INDEX_METADATA` (`noindex, nofollow, nocache`).
- **Helper Modules:**
  - `src/lib/config/business.ts` — Centralized NAP (Name, Address, Phone), coordinates, hours, holiday notes, services, and `isVerified` guard.
  - `src/lib/seo/metadata.ts` — Canonical URLs (HTTPS production origin via `getCanonicalBaseUrl()`), Open Graph (`en_IN`), Twitter/X cards, and `NO_INDEX_METADATA`.
  - `src/lib/seo/structured-data.ts` — Safe Schema.org JSON-LD builders (`MedicalOrganization`, `DiagnosticLab`, `BreadcrumbList`, `Physician`, `MedicalTest`).
  - `src/components/shared/JsonLd.tsx` — XSS-safe `<script type="application/ld+json">` renderer.
  - `src/components/shared/Breadcrumbs.tsx` — Accessible breadcrumb nav emitting `BreadcrumbList` JSON-LD.

---

## 2. Page Title & Metadata Strategy

| Route | Title Target | Canonical | Robots |
|---|---|---|---|
| `/` | `HEALTH MAX — Diagnostic Centre, Pathology & Doctor Appointments` | `/` | `index, follow` |
| `/diagnostic-tests/` | `Diagnostic Tests & Blood Tests` | `/diagnostic-tests/` | `index, follow` |
| `/diagnostic-tests/[slug]/` *(Phase 3)* | Actual test name + sample/prep summary | `/diagnostic-tests/[slug]/` | `index, follow` |
| `/doctors/` | `Find Doctors & Medical Specialists` | `/doctors/` | `index, follow` |
| `/doctors/[slug]/` *(Phase 3)* | Verified doctor name + actual speciality | `/doctors/[slug]/` | `index, follow` |
| `/health-packages/` | `Preventive Health Checkup Packages` | `/health-packages/` | `index, follow` |
| `/health-packages/[slug]/` *(Phase 3)* | Package name + included screening overview | `/health-packages/[slug]/` | `index, follow` |
| `/about/` | `About HEALTH MAX Diagnostic Centre` | `/about/` | `index, follow` |
| `/contact/` | `Contact & Centres` | `/contact/` | `index, follow` |
| `/login/`, `/register/`, `/forgot-password/`, `/reset-password/` | Account routes | — | `noindex, nofollow` |
| `/book/*` | Booking workflows | — | `noindex, nofollow` |
| `/patient/*`, `/admin/*`, `/reception/*`, `/doctor/*`, `/lab/*` | Private portals | — | `noindex, nofollow` |

Every public page has a unique `<h1>`, unique title, unique meta description, and canonical HTTPS URL.

---

## 3. Sitemap & Robots

- **`src/app/sitemap.ts`** (`dynamic = "force-static"`): Uses `getCanonicalBaseUrl()` (always `https://`, never `localhost`). Includes eligible public pages only and dynamically adds verified branches from `getVerifiedBranches()` (and published tests/doctors/packages starting in Phase 3).
- **`src/app/robots.ts`** (`dynamic = "force-static"`): Allows public pages, disallows `/patient/`, `/admin/`, `/reception/`, `/doctor/`, `/lab/`, `/book/`, `/login/`, `/register/`, `/forgot-password/`, `/reset-password/`, and points to `${base}/sitemap.xml`.
- **Important:** `robots.txt` is **not** an access-control mechanism. Private data is protected strictly by Supabase Auth, RLS, and private Storage.

---

## 4. Structured Data (JSON-LD)

| Schema Type | Page(s) | Guardrail |
|---|---|---|
| `MedicalOrganization` | `/` | Omits phone/email until `primaryBranch.isVerified === true` |
| `DiagnosticLab` | `/`, `/contact/`, verified branch pages | Returns `null` unless `branch.isVerified === true` |
| `BreadcrumbList` | All public subpages | Matches visible `<Breadcrumbs />` UI |
| `Physician` | `/doctors/[slug]/` *(Phase 3)* | Returns `null` unless `doctor.isVerified === true` |
| `MedicalTest` | `/diagnostic-tests/[slug]/` *(Phase 3)* | Built from published DB record only |

Validate generated HTML in **Google Rich Results Test** and **Schema Markup Validator** before production launch.

---

## 5. Local SEO Configuration Checklist

Update `src/lib/config/business.ts` with verified records and set `isVerified: true` ONLY after matching Google Business Profile identically:

- [ ] Brand name (`HEALTH MAX`) & legal entity name
- [ ] Branch name, street address, city, state, PIN code
- [ ] Latitude & longitude coordinates
- [ ] Primary contact phone & support email
- [ ] Opening hours (`openingHoursSpecification`) & holiday hours note
- [ ] Google Maps directions URL
- [ ] Services offered & appointment booking URL
- [ ] Official HTTPS domain (`NEXT_PUBLIC_SITE_URL`)

Do not create artificial location pages for areas where Health Max does not have an actual operating branch.

---

## 6. Deployment & Static Rebuild Requirement

- Build-time `generateStaticParams()` fetches **only published, public** records using the anon/publishable key (never `service_role`).
- Newly published doctors, diagnostic tests, or health packages appear immediately in client-side listing searches, but their dedicated static SEO pages (`/doctors/[slug]/`, etc.) and sitemap entries require a new Cloudflare Pages rebuild.
- Doctor booking uses `/book/doctor?doctorId=DOCTOR_UUID` so newly added doctors remain bookable immediately before a rebuild.
- Future automated rebuilds should use a server-side Cloudflare Pages Deploy Hook triggered from a protected Admin Edge Function (never exposed to the browser).

---

## 7. Image SEO & Core Web Vitals

- Prefer **WebP/AVIF** with descriptive filenames and explicit `width`/`height` to prevent CLS.
- Meaningful `alt` text on every content image; `alt=""` on purely decorative visuals.
- Prioritise above-the-fold hero image; lazy-load below-the-fold imagery.
- Fonts (`DM Sans`, `Hanken Grotesk`, `DM Mono`) are loaded via `next/font/google` with `display: "swap"`.
- Public routes do not bundle management portal logic or booking wizard code.
- Test LCP, INP, CLS, and accessibility via **Lighthouse** and **PageSpeed Insights** once Phase 3 Stitch pages are built.

---

## 8. Search Console & Webmaster Setup (Post-Deployment)

1. **Google Search Console:** Verify custom domain property (DNS TXT), submit `https://<domain>/sitemap.xml`, inspect key public URLs, monitor indexing & Core Web Vitals.
2. **Google Business Profile:** Enter identical NAP, verified categories, opening hours, approved photos (no third-party branded images), official HTTPS website, and booking link.
3. **Bing Webmaster Tools:** Verify domain (or import from GSC) and submit `sitemap.xml`.

*(Do not claim verification, indexing, or ranking positions until actually confirmed.)*
