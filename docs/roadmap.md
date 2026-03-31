# Roadmap

Shipyard is built in phases. Each phase delivers a complete, shippable increment.

---

## Phase 1 — Core (ship a real SaaS)

**Goal:** everything you need to sell subscriptions and auto-provision tenants.

### Platform
- [x] Next.js 16 App Router monorepo setup
- [ ] Landing page (hero, features, testimonials, FAQ)
- [ ] Pricing page (config-driven, monthly/annual toggle)
- [ ] Stripe Checkout integration (per-plan sessions)
- [ ] Stripe webhooks (`checkout.session.completed`, `payment_failed`, `subscription.deleted`)
- [ ] `provisionTenant()` — full automated flow
  - [ ] Turso database creation via Platform API
  - [ ] Schema push to new tenant DB
  - [ ] Initial config seed (plan limits, branding defaults)
  - [ ] Admin user creation (PBKDF2)
  - [ ] Vercel project creation + env vars
  - [ ] Vercel deployment trigger
  - [ ] Provisioning log (step-by-step audit trail)
- [ ] Welcome email (Resend)
- [ ] Super-admin panel
  - [ ] Tenant list (paginated, searchable)
  - [ ] Tenant detail + provisioning log
  - [ ] Manual retry for failed steps
  - [ ] Suspend / reactivate actions
- [ ] Platform auth (JWT for super-admin login)

### Tenant Template
- [ ] JWT auth system (login, logout, refresh rotation)
- [ ] RBAC middleware (admin / member / viewer)
- [ ] Basic dashboard shell (layout, nav, overview page)
- [ ] User management (invite, role, deactivate)
- [ ] Settings page (branding config)
- [ ] Password reset flow (email + token)
- [ ] Health check endpoint (`/api/health`)

### Infrastructure
- [ ] `packages/db` — Drizzle schemas + migration utilities
- [ ] `packages/auth` — JWT + password utilities
- [ ] `packages/email` — React Email templates + Resend wrapper
- [ ] `packages/ui` — base component library
- [ ] CI: lint + typecheck on every PR
- [ ] Environment variable documentation

**Exit criteria:** pay → tenant auto-provisioned → tenant can log in. End-to-end in under 60 seconds.

---

## Phase 2 — Polish (make it great to use)

**Goal:** the features that turn a functional SaaS into one people love.

### Platform
- [ ] Stripe Billing Portal (`/api/billing/portal`)
- [ ] Plan upgrade/downgrade via Stripe Portal + webhook sync
- [ ] Super-admin analytics dashboard (MRR, churn, new tenants chart)
- [ ] Email templates: plan change, subscription cancelled
- [ ] i18n for platform (FR/EN)

### Tenant Template
- [ ] Dynamic theming — full branding config (color, logo, font, radius)
- [ ] Custom domains
  - [ ] Vercel API domain attachment
  - [ ] DNS verification polling
  - [ ] SSL status tracking
- [ ] i18n for tenant (FR/EN, per-tenant locale config)
- [ ] Audit log (filterable, exportable)
- [ ] Privacy-first analytics (page views, custom events, dashboard)
- [ ] Dark mode support
- [ ] Email preferences (which transactional emails to receive)

### Developer experience
- [ ] Tenant impersonation from super-admin (opens tenant with admin session)
- [ ] Local dev seed script (creates fake tenants, Stripe test data)
- [ ] Storybook for `packages/ui`
- [ ] Postman/Bruno collection for all API routes

**Exit criteria:** a real customer can use this for 30 days without friction. Tenant can update their branding without contacting support.

---

## Phase 3 — Scale (production-hardened)

**Goal:** the infrastructure and observability features needed to run at scale.

### Reliability
- [ ] Rate limiting (IP-based + user-based, per-route config)
- [ ] Idempotency keys on all provisioning steps (safe to retry)
- [ ] Provisioning queue (BullMQ or Inngest) — decouple from webhook response
- [ ] Automatic retry with exponential backoff for failed provisioning steps
- [ ] Dead letter queue + alerting for permanently failed provisions

### Observability
- [ ] Structured logging (JSON, request ID correlation)
- [ ] Error tracking (Sentry integration)
- [ ] Uptime monitoring (Better Uptime / Checkly)
- [ ] Tenant deployment health dashboard (Vercel deployment status per tenant)
- [ ] Stripe event monitoring (failed webhooks, event lag alerts)

### Security
- [ ] 2FA (TOTP) for tenant admin accounts
- [ ] Session listing + remote revocation
- [ ] Login notification emails
- [ ] Suspicious activity detection (impossible travel, brute force)
- [ ] GDPR: data export + account deletion endpoints
- [ ] Security headers audit (CSP, HSTS, permissions policy)

### Performance
- [ ] Tenant DB connection pooling (Turso HTTP client for edge)
- [ ] Static generation for public-facing tenant pages
- [ ] Image optimization pipeline
- [ ] Bundle size monitoring

**Exit criteria:** 1,000 tenants, zero incidents from infrastructure limitations.

---

## Phase 4 — Marketplace (grow the ecosystem)

**Goal:** turn Shipyard into a platform where operators can offer multiple products and plugins.

### Multi-template support
- [ ] Template registry — operators can offer multiple tenant templates
- [ ] Template versioning — tenants can be on different template versions
- [ ] Template marketplace — third-party templates installable
- [ ] Template migration — move tenant from one template to another

### Plugin system
- [ ] Plugin API — hooks into tenant lifecycle events (provision, suspend, upgrade)
- [ ] Plugin marketplace — installable per-tenant or platform-wide
- [ ] Official plugins: CRM sync, Zapier, webhooks, API keys

### White-labeling
- [ ] Full white-label mode — remove all Shipyard branding
- [ ] Custom platform domain (operators run platform at their own domain)
- [ ] Custom email domain per operator
- [ ] Operator-level theming

### Developer API
- [ ] Public REST API for tenant management
- [ ] API key management (scoped keys, usage tracking)
- [ ] Webhooks from platform to operator's systems
- [ ] SDK: `@shipyard/node` client

**Exit criteria:** a third-party developer can build a plugin and publish it to the marketplace without modifying core Shipyard code.

---

## What's not in scope

These are intentional non-goals to keep Shipyard focused:

- **CMS / content management** — use Contentful, Sanity, or similar
- **AI features** — plug in your own AI layer
- **Mobile apps** — Shipyard is web-only
- **Self-hosted database** — Turso is the prescribed DB layer
- **Multi-region replication** — Turso handles this at the DB level
