# ⚓ Shipyard

> **Launch a fleet of isolated SaaS tenants from a single codebase.**

Shipyard is a production-ready multi-tenant SaaS template. It gives you a **platform app** (landing, pricing, Stripe checkout, auto-provisioning, super-admin) and a **tenant template** (per-client deployment with its own isolated database). Every new paying customer gets their own Vercel deployment and their own Turso database — provisioned automatically in seconds.

Stop building the same SaaS scaffolding over and over. Shipyard is the starting gun.

---

## What's inside

```
shipyard/
├── apps/
│   ├── platform/        # Your SaaS platform (marketing, billing, admin)
│   └── tenant-template/ # The app deployed for each customer
├── packages/
│   ├── db/              # Drizzle schemas (platform + tenant)
│   ├── auth/            # JWT auth utilities
│   ├── email/           # Resend email templates
│   └── ui/              # Shared component library
└── docs/                # You are here
```

---

## Architecture at a glance

```
┌─────────────────────────────────────────┐
│              PLATFORM APP               │
│  Landing · Pricing · Checkout · Admin   │
│         platform.yourapp.com            │
└──────────────────┬──────────────────────┘
                   │ Stripe Webhook → provisionTenant()
                   ▼
        ┌──────────────────────┐
        │   Provisioning Flow  │
        │  1. Turso DB create  │
        │  2. Schema push      │
        │  3. Seed config      │
        │  4. Create admin     │
        │  5. Vercel deploy    │
        │  6. Welcome email    │
        └──────────┬───────────┘
                   │
        ┌──────────▼───────────┐
        │   TENANT DEPLOYMENT  │        (one per customer)
        │  customer.app.com    │
        │  ─────────────────   │
        │  Next.js App Router  │
        │  Turso DB (isolated) │
        │  Custom branding     │
        └──────────────────────┘
```

Each tenant is a fully isolated Vercel project with its own Turso database. No shared state. No noisy neighbors.

---

## Features

### Platform
- **Marketing landing page** — customizable, i18n-ready (FR/EN)
- **Dynamic pricing page** — driven by config, no redeploys
- **Stripe Checkout** — subscriptions, one-time payments, trials
- **Stripe webhooks** — payment events trigger provisioning
- **Auto-provisioning** — Turso DB + Vercel deploy in one webhook handler
- **Super-admin dashboard** — list tenants, view stats, trigger actions
- **Transactional emails** — welcome, payment failed, subscription events

### Tenant Template
- **Isolated database** — one Turso DB per tenant, zero cross-contamination
- **JWT auth** — HS256 tokens, PBKDF2 password hashing, refresh token rotation
- **Tenant dashboard** — ready to extend for your domain logic
- **Dynamic theming** — per-tenant colors, logo, fonts from DB config
- **Custom domains** — map `client.com` to their Vercel deployment
- **i18n** — next-intl, FR/EN by default, easily extendable

### Developer Experience
- **TypeScript strict** — end-to-end type safety
- **Drizzle ORM** — type-safe queries, lightweight, edge-ready
- **Monorepo** — shared packages, one `pnpm install`
- **Edge-first** — Turso + Vercel Edge Functions = low latency everywhere

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript (strict) |
| Database | Turso (libsql) + Drizzle ORM |
| Payments | Stripe (Checkout + Billing Portal) |
| Auth | JWT HS256 (jose) + PBKDF2 |
| Email | Resend |
| Deployment | Vercel (platform API for tenant provisioning) |
| Styling | Tailwind CSS v4 |
| i18n | next-intl |
| Animations | GSAP + Three.js |
| Package manager | pnpm 12 (workspaces) |

---

## Quick start

### Prerequisites
- Node.js 26 (exact version in `.nvmrc`)
- pnpm 12.22.0: `npm install -g pnpm@12.22.0` (Node 26 no longer ships corepack)
- Accounts: Turso, Vercel, Stripe, Resend

```bash
# Clone the repo
git clone https://github.com/Tmauc/shipyard.git my-saas
cd my-saas

# Install dependencies
pnpm install

# Set up environment variables
cp apps/platform/.env.example apps/platform/.env.local
cp apps/tenant-template/.env.example apps/tenant-template/.env.local

# Push platform DB schema
pnpm --filter platform db:push

# Run the platform locally
pnpm --filter platform dev
```

Run the smoke test suite against both built apps with `pnpm build && pnpm test` (uses Node's built-in test runner, local temp SQLite databases, and no external calls).

Visit `http://localhost:3000`. The platform is running. See [Getting Started](docs/getting-started.md) for the full setup guide.

### Install policy

`pnpm-workspace.yaml` only accepts dependency versions published for at least 7 days and blocks every install script not set to `true` in `allowBuilds`. `npm install` is refused. See [Adding and updating dependencies](docs/getting-started.md#adding-and-updating-dependencies).

---

## Documentation

| Doc | Description |
|---|---|
| [Architecture](docs/architecture.md) | System design, data models, auth flow |
| [Features](docs/features.md) | Complete feature specifications |
| [Getting Started](docs/getting-started.md) | Setup, env vars, first tenant |
| [API Reference](docs/api.md) | Platform + tenant API routes |
| [Tech Decisions](docs/tech-decisions.md) | Why this stack, trade-offs |
| [Roadmap](docs/roadmap.md) | What's built, what's next |

---

## How provisioning works

1. User hits `/pricing`, picks a plan
2. Redirected to Stripe Checkout
3. Payment succeeds → Stripe fires `checkout.session.completed`
4. Platform webhook calls `provisionTenant()`:
   - Creates a new Turso database via Platform API
   - Pushes the tenant schema (Drizzle migrations)
   - Seeds initial configuration (plan limits, branding defaults)
   - Creates the admin user with hashed password (PBKDF2)
   - Creates a Vercel project from the tenant-template repo
   - Sets all env vars (DB URL, auth secret, tenant config)
   - Triggers a Vercel deployment
5. Welcome email sent via Resend with login credentials
6. Tenant is live at `{slug}.yourapp.com` in ~45 seconds

---

## Philosophy

**One template, infinite SaaS products.** Shipyard is intentionally generic at the infrastructure level so you can focus on your domain logic. The tenant template is where your product lives — Shipyard just handles everything else.

**Isolation by default.** Every tenant gets their own database and their own deployment. No shared tables with a `tenant_id` column. No risk of data leakage. No noisy neighbors. Real isolation.

**Production from day one.** This isn't a toy. It handles real payments, real auth, real deployments. You can ship to real customers the same week you clone this repo.

---

## Contributing

PRs welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## License

MIT
