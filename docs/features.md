# Features

Complete specification of every feature in Shipyard, organized by app.

---

## Platform app

### Landing page

- Hero section with animated headline + CTA
- Feature grid with icons
- Social proof (testimonials, logos)
- Pricing section (linked to live config)
- FAQ accordion
- Footer with links
- Fully i18n-ready (next-intl)
- GSAP scroll animations
- Mobile responsive

### Pricing page

- Plan cards driven by a config file (no redeploy needed to change prices)
- Feature comparison table
- Plan highlight / recommended badge
- Toggle monthly/annual billing (annual discount)
- CTA buttons link directly to Stripe Checkout per plan
- Trial period support (configurable per plan)

### Stripe integration

**Checkout**
- `POST /api/checkout` creates a Stripe Checkout Session per plan
- Success/cancel redirect URLs with session ID passthrough
- Metadata on session: `tenantSlug`, `plan`, `email`
- Support for trials: `subscription_data.trial_period_days`

**Webhooks** (`POST /api/webhooks/stripe`)
- `checkout.session.completed` → trigger provisioning
- `customer.subscription.updated` → update plan in platform DB
- `customer.subscription.deleted` → suspend tenant
- `invoice.payment_failed` → email warning, grace period logic
- `invoice.payment_succeeded` → reactivate if suspended
- All events deduplicated via `stripe_events` table

**Customer Portal**
- `POST /api/billing/portal` creates a Stripe Billing Portal session
- Tenant can upgrade/downgrade plan
- Tenant can update payment method
- Tenant can cancel subscription
- Plan changes reflect in platform DB via webhook

**Subscription management**
- Current plan stored on tenant record
- Plan limits enforced at API level (max users, max storage, features)
- Upgrade/downgrade prorated automatically by Stripe

### Automatic provisioning

See [architecture.md](architecture.md) for the full flow. Summary:

- Triggered by `checkout.session.completed` webhook
- Creates Turso database via Platform API
- Pushes tenant schema (Drizzle migrations)
- Seeds config (plan limits, branding defaults, feature flags)
- Creates admin user (PBKDF2 hash)
- Creates Vercel project from tenant-template repo
- Sets all env vars on Vercel project
- Triggers Vercel deployment
- Records provisioning steps in `provisioning_logs`
- Sends welcome email with login credentials

**Error handling**
- Each step logged with status in `provisioning_logs`
- Failed steps can be retried via super-admin panel
- Partial provisioning is detectable and recoverable
- Idempotent: re-running `provisionTenant` for an existing slug is safe

### Super-admin panel

Access restricted to `platform_users` with `role = 'super_admin'`.

**Tenant list**
- Paginated table: slug, name, plan, status, created date, MRR
- Filter by status, plan, date range
- Search by slug or email
- Export to CSV

**Tenant detail**
- Full tenant info + Stripe subscription link
- Provisioning log timeline
- Quick actions: suspend, reactivate, delete
- Impersonate (opens tenant app in admin mode)
- View tenant's Vercel project + deployment logs
- Manually trigger re-provisioning steps

**Analytics dashboard**
- Total tenants, active tenants, MRR, churn
- New tenants over time (chart)
- Plan distribution (pie chart)
- Provisioning success/failure rate

**System health**
- Recent Stripe webhook events + status
- Provisioning queue length
- Turso API status
- Vercel API status

### Transactional emails (Resend)

| Template | Trigger |
|---|---|
| `welcome` | Provisioning complete — contains login URL + temp password |
| `payment_failed` | `invoice.payment_failed` — payment retry instructions |
| `subscription_cancelled` | `customer.subscription.deleted` — offboarding info |
| `plan_upgraded` | Subscription updated to higher plan |
| `plan_downgraded` | Subscription updated to lower plan |
| `password_reset` | User requests password reset (platform admin users) |

All templates built with React Email, rendered server-side, sent via Resend API.

---

## Tenant template

### Authentication

**Login / logout**
- `POST /auth/login` — email + password, returns access token, sets refresh cookie
- `POST /auth/logout` — revokes refresh token, clears cookie
- `POST /auth/refresh` — rotates refresh token, returns new access token
- `POST /auth/reset-password/request` — sends reset email
- `POST /auth/reset-password/confirm` — validates token, sets new password

**Session management**
- Access token: JWT HS256, 15 min TTL
- Refresh token: 32 random bytes, stored as SHA-256 hash in DB, 30 day TTL
- httpOnly + Secure + SameSite=Strict cookie for refresh token
- Automatic token refresh via middleware (no user action required)
- All tokens for a user revocable from admin panel

**Role-based access control**
- `admin` — full access, user management, config changes
- `member` — standard access to tenant features
- `viewer` — read-only access
- Route-level protection via Next.js middleware
- API-level protection via `withAuth` wrapper

### Tenant dashboard

- Overview page: stats, recent activity, quick actions
- Settings page: branding, config, plan info
- Users page: invite, manage, remove team members
- Audit log: filterable activity history
- Account page: profile, password change

### User management

- Invite users by email (sends invite link)
- Role assignment (admin / member / viewer)
- Deactivate / reactivate users
- Bulk actions
- Max users enforced from plan limits

### Dynamic theming

Configuration stored in `config` table under `"branding"` key:

```json
{
  "primaryColor": "#6366f1",
  "secondaryColor": "#f59e0b",
  "logo": "https://...",
  "logoAlt": "Acme logo",
  "fontFamily": "Inter",
  "borderRadius": "md",
  "darkMode": "auto"
}
```

- CSS variables generated server-side from config
- Applied via `<style>` tag in root layout
- No redeploy needed — changes take effect on next page load
- Tenant admin can update branding from their dashboard

### Custom domains (Phase 2)

- Tenant inputs `app.theirdomain.com` in settings
- Platform calls Vercel API to add domain to project
- Platform displays DNS instructions (CNAME record)
- Verification polling via cron (or manual re-check button)
- SSL provisioned automatically by Vercel
- Domain status: `pending_dns` | `pending_ssl` | `active` | `error`

### i18n

- next-intl for all UI strings
- FR + EN by default
- Locale stored in `config` table per tenant
- User locale preference stored in cookie
- All email templates i18n-aware
- Easy to add new locales: add JSON file + Resend template

### Analytics per tenant (Phase 2)

- Page view tracking (privacy-first, no third-party scripts)
- Event tracking API: `POST /api/analytics/event`
- Dashboard: daily/weekly/monthly active users, top pages, events
- Data stored in tenant's own Turso DB (no data leaves tenant)
- Retention configurable (default: 90 days)

### Rate limiting

- Middleware-based, applied to all API routes
- Configurable per route (login stricter than others)
- IP-based for unauthenticated routes
- User-based for authenticated routes
- Plan-based limits (e.g., API calls/minute varies by plan)
- Redis or upstash-ratelimit for counter storage

### Health check endpoint

`GET /api/health` returns:
```json
{
  "status": "ok",
  "db": "ok",
  "version": "1.0.0",
  "uptime": 12345
}
```

Used by Vercel for deployment health checks and external monitoring.

---

## Shared packages

### `packages/db`

- Platform Drizzle schema
- Tenant Drizzle schema
- Migration utilities
- Helper to build a DB client from env (platform vs tenant)

### `packages/auth`

- `signToken(payload, secret)` — creates JWT
- `verifyToken(token, secret)` — verifies + returns payload
- `hashPassword(password)` — PBKDF2 with random salt
- `verifyPassword(password, hash, salt)` — constant-time comparison
- `generateRefreshToken()` — 32 cryptographically random bytes
- `withAuth(handler, options)` — API route wrapper

### `packages/email`

- React Email templates for all transactional emails
- `sendEmail(template, to, data)` — Resend API wrapper
- Preview server for templates during development

### `packages/ui`

- Button, Input, Select, Modal, Table, Badge components
- Tailwind v4 based
- Used by both platform and tenant apps
- Dark mode aware
