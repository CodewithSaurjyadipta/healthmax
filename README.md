# HEALTH MAX — Healthcare, Diagnostic Centre & Doctor Appointment Platform

Full-stack patient-facing healthcare platform with diagnostic test booking, doctor appointments, payment processing, and role-based internal operations portals.

## Architecture Overview

| Layer | Technology |
|---|---|
| Frontend | Next.js App Router, React, TypeScript (strict), Tailwind CSS v4 |
| Forms & Data | React Hook Form, Zod, TanStack Query, Lucide React, date-fns |
| Hosting | Cloudflare Pages Free (static HTML export) |
| Backend | Supabase (PostgreSQL, Auth, Edge Functions, Storage, RPC, RLS) |
| Payments | Provider-agnostic Edge Functions (initial target: Razorpay; Cashfree-ready) |

## Cloudflare Pages Static Export Constraints

`next.config.ts` is configured with:

```ts
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};
```

- **Build command:** `npx next build`
- **Build output directory:** `out`
- **Production branch:** `main`

Because there is no Next.js server running at request time:
- **Do not use:** Server Actions, runtime API routes (`app/api/*`), `next/headers`, `next/cookies`, middleware/proxy, runtime SSR, or ISR.
- **Public SEO pages:** Individual `/doctors/[slug]`, `/diagnostic-tests/[slug]`, and `/health-packages/[slug]` pages are statically generated at build time using `generateStaticParams()` from published records via the public anon key only. Newly published slug pages require a new static deployment.
- **Immediate booking for new doctors:** Doctor booking uses `/book/doctor?doctorId=DOCTOR_UUID` so newly added doctors are bookable immediately without waiting for a rebuild.
- **Never expose secrets:** Service-role keys, payment secrets, webhook signing secrets, and deploy hooks belong strictly in Supabase Edge Function secrets—never in `NEXT_PUBLIC_*` variables.

## Security Decisions

- **Diagnostic reports (`/patient/reports/`):** Unauthenticated lookup using only a mobile number or Lab ID is strictly prohibited. Reports require Supabase Auth, patient ownership verification via RLS, private Storage, release approval, short-lived signed download URLs, and access audit logging.
- **Role protection:** Self-registration creates `patient` accounts only. Privileged roles are managed server-side and enforced via PostgreSQL RLS.
- **Payments & pricing:** Totals are calculated server-side from database records; payment status and booking status are tracked separately.

## Local Development

### 1. Environment Files

Separate templates are provided for each environment (never commit `.env.local` or real secrets):

- `.env.example` — **Local** development (points strictly to `http://127.0.0.1:54331`, never production).
- `.env.staging.example` — **Staging** (configure in Cloudflare Pages Preview + Supabase CLI secrets).
- `.env.production.example` — **Production** (configure in Cloudflare Pages `main` + Supabase CLI secrets).

### 2. Supabase Local Development (Docker-Based)

HEALTH MAX uses the traditional Docker-based Supabase CLI workflow (PostgreSQL, Auth, Storage, Realtime, PostgREST, Edge Functions, and Studio running as local Docker containers bound to `127.0.0.1` — **do not** enable the experimental Supabase Native Runtime or expose local Docker ports to public networks).

**Prerequisites:** Docker Desktop running on macOS. `supabase` is installed as a project `devDependency`.

```bash
# Install dependencies (includes supabase CLI)
npm install

# Initialise local Supabase config (already run once)
npx supabase init

# Start local Supabase Docker stack
npx supabase start

# Inspect local URLs, keys, and running containers
npx supabase status

# Reset database, apply all SQL migrations, and run synthetic supabase/seed.sql
npx supabase db reset

# Generate TypeScript database types
npx supabase gen types typescript --local > src/types/database.types.ts

# Stop local Supabase Docker containers
npx supabase stop
```

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the local `anon key` printed by `npx supabase status` (keep `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54331`). Note: local API port uses `54331` instead of `54321` to avoid a macOS port conflict with CleanMyMac.

### 3. Next.js Development & Verification

```bash
npm run dev         # http://localhost:3000 (connected to local Supabase)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm run build       # static export to out/
npm run verify      # all three
npm run test:e2e    # Playwright E2E suite against static export (out/)
```

### 4. Playwright E2E Tests

With local Docker Supabase running (`npx supabase start`) and the static export built (`npx next build --webpack`), run:

```bash
npm run test:e2e
```

Playwright serves the real static export from `out/` on `http://127.0.0.1:4173`, runs Desktop (`1280x800`) and Mobile (`390x844`) projects, creates isolated ephemeral fixtures, and deletes all test records and uploaded files in `afterAll` so `supabase/seed.sql` remains empty.

## Business Information Placeholders

All unverified business details (addresses, phones, emails, hours, legal entity details) live in `src/lib/config/business.ts` and are clearly marked as placeholders. Do not ship unverified credentials, certifications, or third-party branded images (note: Stitch `about_us` placeholder images contain third-party logos and must be replaced before launch).

## Original Stitch Design Exports

All 17 original Google Stitch screen folders and both specification markdown files are preserved untouched at the workspace root as the UI reference.
