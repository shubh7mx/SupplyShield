<div align="center">

# SupplyShield

**Intelligent Supplier Due Diligence & Risk Assessment System**

An evidence-backed procurement workspace that verifies suppliers, calculates explainable risk, routes approval decisions, and exposes live portfolio intelligence through an OpenRouter tool-calling copilot.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![OpenRouter](https://img.shields.io/badge/AI-OpenRouter%20Tool%20Calling-6B5BFF)](https://openrouter.ai/)
[![Deploy on Vercel](https://img.shields.io/badge/Deploy-Vercel-000?logo=vercel)](https://vercel.com/)

</div>

---

## Overview

Automotive procurement teams often evaluate hundreds of raw-material, spare-part, and electronic-component suppliers across disconnected spreadsheets. Important risks such as missing certificates, expired registrations, repeated quality complaints, weak delivery performance, and compliance failures can be overlooked.

SupplyShield centralizes the entire pre-approval process into one auditable workflow:

1. Register a supplier and its primary business details.
2. Verify GST registration, business licence, and category-specific mandatory certifications.
3. Record delivery, quality, financial, and compliance assessments.
4. Receive a deterministic **Low / Medium / High** risk classification with a full explanation.
5. Approve, reject, or request additional documents as a procurement manager.
6. Explore live portfolio risk through dashboards, filters, and the AI Risk Copilot.

## Screenshots

<p align="center">
  <img src="docs/screenshots/login.jpg" alt="SupplyShield secure login with procurement manager and administrator demo access" width="100%" />
</p>

<table>
  <tr>
    <td width="50%"><strong>Portfolio Command Center</strong><br /><img src="docs/screenshots/dashboard.jpg" alt="Supplier risk dashboard with animated portfolio metrics and risk distribution" /></td>
    <td width="50%"><strong>Supplier Directory</strong><br /><img src="docs/screenshots/suppliers.jpg" alt="Searchable supplier directory with category, risk, and approval filters" /></td>
  </tr>
  <tr>
    <td width="50%"><strong>Explainable Supplier Risk</strong><br /><img src="docs/screenshots/supplier-risk.jpg" alt="Supplier 360 view with risk explanation, mandatory gates, factors, and evidence signals" /></td>
    <td width="50%"><strong>Document Verification</strong><br /><img src="docs/screenshots/document-verification.jpg" alt="GST, business licence, and mandatory certification verification workflow" /></td>
  </tr>
  <tr>
    <td width="50%"><strong>AI Risk Copilot</strong><br /><img src="docs/screenshots/copilot.jpg" alt="OpenRouter-powered risk copilot with authenticated tool calling" /></td>
    <td width="50%"><strong>Administration Console</strong><br /><img src="docs/screenshots/admin-console.jpg" alt="Admin console for risk policy, user roles, and audit logs" /></td>
  </tr>
</table>

## Key Features

| Area | Capabilities |
|---|---|
| **Authentication & roles** | Supabase Auth, HTTP-only sessions, CSRF protection, login rate limiting, and separate Procurement Manager and Administrator access. |
| **Supplier onboarding** | Legal name, contact details, registration number, business category, and location with unique-registration validation. |
| **Document verification** | GST submission and verification, business licence dates, mandatory certification checklist by category, expiry tracking, and direct post-registration routing into verification. |
| **Supplier assessment** | Delivery-capacity commitment, on-time delivery rate, lead time, quality rating, complaint history, repeat-complaint detection, financial stability, and compliance status. |
| **Explainable risk engine** | Weighted four-dimension score, hard risk gates, evidence confidence, plain-language explanation, factor contributions, evidence signals, and historical risk trajectory. |
| **Approval workflow** | Manager-only approve, reject, and request-additional-documents actions with decision notes, requested evidence, and mandatory override justification for High-risk approvals. |
| **Dashboard** | Total suppliers, approved suppliers, pending decisions, open high-risk suppliers, risk distribution, category exposure, decision health, and priority review queue. |
| **Search & filtering** | Text search plus category, risk-level, and approval-status filters with drill-down links from dashboard metrics. |
| **Administration** | User role and active-status management, versioned risk policy editing, mandatory certifications by category, weight validation, and automatic supplier reevaluation. |
| **AI Risk Copilot** | OpenRouter tool calling for live metrics, supplier search, supplier evidence, action queue, risk policy, and validated supplier registration. |
| **Security & audit** | Row Level Security on every application table, parameterized SQL, Zod validation, append-only audit events, workflow timeline, and security headers. |
| **Experience** | Premium glassmorphism interface, route skeletons, animated counters, rings, bars, staggered reveals, hover states, responsive layouts, and reduced-motion support. |

## Risk Model

Every supplier is scored from **0–100**, where higher means greater risk.

| Dimension | Default weight | Inputs |
|---|---:|---|
| Documentation & compliance | 35% | GST, business licence, mandatory certifications, expiry dates, verification state, compliance review |
| Quality performance | 25% | Quality rating, 12-month complaint count, repeated complaint flag |
| Delivery capability | 20% | On-time delivery rate, delivery-capacity confirmation |
| Financial stability | 20% | Financial stability assessment |

### Hard Gates

The following conditions force **High risk** regardless of the weighted average:

- Missing or expired GST registration
- Missing or expired business licence
- Missing or expired mandatory certification for the supplier's category
- Failed minimum compliance review

Repeated quality complaints enforce a **minimum Medium risk** classification. Each evaluation also stores an **evidence-confidence score** based on verified required documents and assessment completeness.

> **Why deterministic scoring with AI assistance?** Procurement decisions must be reproducible and auditable. The numeric score is computed by inspectable rules, while AI assists with tool-driven exploration and explanation using the same live data.

## Architecture

```mermaid
flowchart LR
    U[Procurement Manager / Admin] --> N[Next.js App Router]
    N --> P[proxy.ts Session Refresh]
    N --> R[Protected Pages & API Routes]
    R --> A[Supabase Auth]
    R --> S[Supabase Postgres + RLS]
    R --> G[Deterministic Risk Engine]
    R --> L[Audit & Workflow Events]
    R --> O[OpenRouter Tool Calling]
    O --> T[Authenticated Read/Write Tools]
    T --> S
```

### Stack

- **Frontend:** Next.js 16 App Router, React 19, TypeScript, custom responsive CSS, Lucide icons
- **Backend:** Next.js Route Handlers, Zod validation, server-side authorization
- **Database:** Supabase Postgres (transaction pooler), PGlite fallback for local zero-setup development
- **Authentication:** Supabase Auth via `@supabase/ssr`
- **AI:** OpenRouter Chat Completions with function/tool calling (`openrouter/free`, fallback `meta/muse-ember-1.1:free`)
- **Hosting:** Vercel Hobby + Supabase Free + OpenRouter free models

## Project Structure

```text
app/
├── (app)/                 Protected application routes
│   ├── admin/             Risk policy, users, audit log
│   ├── assistant/         AI Risk Copilot
│   ├── dashboard/         Portfolio command center
│   └── suppliers/         Directory, registration, Supplier 360 workspace
├── api/                   Authenticated API route handlers
├── login/                 Supabase Auth sign-in
└── globals.css            Glassmorphism theme, skeletons, motion, responsive layout
components/                Client interfaces, forms, charts, skeletons, navigation
lib/
├── ai.ts                  OpenRouter tool-calling loop and model fallback
├── ai-tools.ts            Authenticated tool definitions and execution
├── auth.ts                Session lookup, role guards, CSRF verification
├── data.ts                Supplier, dashboard, and admin queries
├── risk.ts                Deterministic risk engine and policy validation
├── suppliers.ts           Registration, verification, assessment, decisions
└── supabase/              Browser-aware SSR client, admin provisioning, config
scripts/                   Live Supabase and end-to-end verification scripts
tests/                     Risk-engine and password security tests
docs/                      Problem-statement requirements audit
proxy.ts                   Route protection and Supabase session refresh
```

## Getting Started

### Prerequisites

- Node.js 22 or newer
- A Supabase project (recommended for hosted auth + persistent Postgres)
- Optional: OpenRouter API key for live AI tool calling

### 1. Install dependencies

```powershell
npm.cmd install
```

### 2. Configure environment

Copy `.env.example` to `.env` and fill in your project values:

```env
# Supabase Auth and Postgres
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres

# OpenRouter tool-calling assistant
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=openrouter/free

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
SEED_DEMO_DATA=true
```

> **Important:** Use the Supabase **Transaction pooler** connection string on port `6543`. The direct `db.<project>.supabase.co` host is IPv6-only and generally does not work from Vercel or IPv4-only networks.

### 3. Start developing

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`.

When Supabase variables are configured, the app uses Supabase Auth and Supabase Postgres. With no database URL, it falls back to an embedded PGlite database under `.data/pglite` for zero-setup local evaluation.

### Demo Accounts

When `SEED_DEMO_DATA=true` is set for a fresh database:

| Role | Email | Password |
|---|---|---|
| Procurement Manager | `manager@supplyshield.demo` | `Manager123!` |
| Administrator | `admin@supplyshield.demo` | `Admin123!` |

Before production use, set `SEED_DEMO_DATA=false` and configure `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`.

## AI Risk Copilot

The copilot uses OpenRouter's Chat Completions API with tool calling. It can call authenticated server tools to:

- Load portfolio metrics and suppliers needing attention
- Search and filter suppliers
- Inspect a supplier's documents, assessment, risk factors, hard gates, and timeline
- Load the action queue and active risk policy
- Register a supplier through the same validated service as the web form

The copilot cannot approve or reject suppliers. Those actions remain restricted to the Procurement Manager workflow.

### Model behavior

- Primary configured model: `OPENROUTER_MODEL` or `openrouter/free`
- Fallback on empty/failed responses: `meta/muse-ember-1.1:free`
- Requests time out quickly and fall back cleanly instead of hanging the interface
- Without an API key, the interface uses a clearly labeled local demo mode

## Deploying for Free

1. Create a Supabase project and open **Connect → Transaction pooler**. Copy the port `6543` URI into `DATABASE_URL`.
2. Copy the project URL, publishable key, and service-role key from **Project Settings → API**.
3. Import the repository into **Vercel Hobby**.
4. Add the environment variables from `.env.example` in the Vercel project settings.
5. Deploy. On first login, the schema and RLS are initialized and demo/users are provisioned when enabled.

## Verification

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
```

The automated tests cover:

- Low-risk classification for complete evidence and strong performance
- High-risk hard gates for missing certifications and expired business licences
- Minimum Medium classification for repeated quality complaints
- High-risk classification for non-compliance
- Risk-policy weight validation
- Salted password hashing and verification

Additional live scripts:

- `scripts/supabase-check.mjs` — Supabase Auth, Postgres, RLS, role enforcement, and OpenRouter tool calling
- `scripts/e2e-check.mjs` — full registration, verification, assessment, approval, override, and cleanup workflow

## Security Model

- **Authentication:** Supabase Auth with session refresh in `proxy.ts`; local fallback uses salted scrypt hashes.
- **Authorization:** Every protected API route verifies the session and role server-side. Manager-only decisions reject administrators; admin routes reject managers.
- **CSRF:** All mutating API requests require a matching CSRF header derived from an HttpOnly session.
- **Input validation:** Zod schemas enforce types, lengths, ranges, enums, and object structure at trust boundaries.
- **SQL safety:** All values are passed as bound parameters through Postgres.js or PGlite.
- **Database isolation:** Row Level Security is enabled on all application tables with no public policies. Browser-facing Supabase keys cannot directly query supplier data.
- **Auditability:** Authentication, supplier changes, document changes, assessments, decisions, overrides, policy versions, and user updates are recorded in the audit log.
- **Headers:** `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy` are configured in `next.config.ts`.

## Problem Statement Coverage

All required features from the problem statement are implemented and mapped in [`docs/PROBLEM_STATEMENT_AUDIT.md`](docs/PROBLEM_STATEMENT_AUDIT.md).

- Secure login and separate manager/admin roles
- Supplier registration
- GST, business licence, and certification verification
- Delivery, quality, financial, and compliance assessment
- Automatic Low/Medium/High risk classification
- Approve, reject, and request-additional-documents workflow
- Required dashboard metrics
- Search and filtering
- Explainable AI/risk-scoring behavior

## Known Limitations

- Document evidence is recorded as structured verification metadata and expiry dates; binary file storage and OCR upload are not implemented yet.
- The local PGlite database is intended for zero-setup demos and development; use Supabase Postgres in production.
- Free OpenRouter models can have temporary upstream rate limits; the fallback improves reliability but does not guarantee availability.

## License

This project was built for the provided hackathon problem statement. Add a license file before distributing externally.
