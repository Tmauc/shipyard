# Architecture

## System overview

Shipyard is composed of two distinct applications that work together:

1. **Platform** (`apps/platform`) — the SaaS operator's app. Handles marketing, billing, tenant management.
2. **Tenant Template** (`apps/tenant-template`) — the app deployed per customer. Each customer runs their own isolated instance.

```
┌──────────────────────────────────────────────────────────────────┐
│                          INTERNET                                │
└───────────┬──────────────────────────────────┬───────────────────┘
            │                                  │
            ▼                                  ▼
┌───────────────────────┐         ┌────────────────────────────────┐
│     PLATFORM APP      │         │        TENANT DEPLOYMENTS      │
│  platform.yourapp.com │         │                                │
│  ─────────────────    │         │  ┌──────────────────────────┐  │
│  Landing page         │         │  │  tenant-a.yourapp.com    │  │
│  Pricing              │         │  │  Vercel Project A        │  │
│  Stripe Checkout      │         │  │  Turso DB: db-tenant-a   │  │
│  Webhook handlers     │         │  └──────────────────────────┘  │
│  Super-admin panel    │         │                                │
│  ─────────────────    │         │  ┌──────────────────────────┐  │
│  Vercel Project       │         │  │  tenant-b.yourapp.com    │  │
│  Turso DB: platform   │         │  │  Vercel Project B        │  │
└──────────┬────────────┘         │  │  Turso DB: db-tenant-b   │  │
           │                      │  └──────────────────────────┘  │
           │ provisions           │                                │
           ▼                      │  ┌──────────────────────────┐  │
┌──────────────────────┐          │  │  tenant-n.yourapp.com    │  │
│   EXTERNAL SERVICES  │          │  │  Vercel Project N        │  │
│  ──────────────────  │          │  │  Turso DB: db-tenant-n   │  │
│  Stripe              │──────────▶  └──────────────────────────┘  │
│  Turso Platform API  │          └────────────────────────────────┘
│  Vercel API          │
│  Resend              │
└──────────────────────┘
```

---

## Provisioning flow

This is the heart of Shipyard. When a user pays, everything spins up automatically.

```
User
 │
 ├─▶ GET /pricing
 │     └─ Renders plan cards from config
 │
 ├─▶ POST /api/checkout
 │     └─ Creates Stripe Checkout Session
 │         └─ Redirects user to stripe.com/pay
 │
 ├─▶ (Payment succeeds on Stripe)
 │
 └─▶ POST /api/webhooks/stripe  ◀── Stripe fires checkout.session.completed
       │
       └─▶ provisionTenant(session)
             │
             ├─ 1. CREATE TURSO DATABASE
             │     turso.createDatabase({ name: `db-${slug}` })
             │     → returns { hostname, token }
             │
             ├─ 2. PUSH TENANT SCHEMA
             │     drizzle-kit push --config=tenant.config.ts
             │     (runs against new DB URL)
             │
             ├─ 3. SEED INITIAL CONFIG
             │     INSERT INTO config (plan, limits, branding_defaults)
             │     INSERT INTO feature_flags (defaults)
             │
             ├─ 4. CREATE ADMIN USER
             │     password = generatePassword()
             │     hash = pbkdf2(password, salt, 100000, sha256)
             │     INSERT INTO users (email, hash, role='admin')
             │
             ├─ 5. CREATE VERCEL PROJECT
             │     vercel.createProject({
             │       name: slug,
             │       gitRepo: 'Tmauc/shipyard', (tenant-template branch)
             │       envVars: {
             │         TURSO_URL: `libsql://${hostname}`,
             │         TURSO_TOKEN: token,
             │         JWT_SECRET: generateSecret(),
             │         TENANT_SLUG: slug,
             │         ...
             │       }
             │     })
             │     vercel.createDeployment({ projectId })
             │
             ├─ 6. RECORD IN PLATFORM DB
             │     INSERT INTO tenants (slug, email, plan, vercel_project_id, turso_db_name, status='deploying')
             │
             └─ 7. SEND WELCOME EMAIL
                   resend.send({
                     to: customer_email,
                     template: 'welcome',
                     data: { loginUrl, tempPassword }
                   })
```

Average provisioning time: **30–60 seconds** (dominated by Vercel deploy queue).

The webhook responds 200 immediately and runs provisioning asynchronously. Vercel's deployment webhook updates tenant status to `active` when the deploy completes.

---

## Data model

### Platform database (1 per SaaS operator)

```sql
-- Core tenant registry
tenants
  id              uuid PRIMARY KEY
  slug            text UNIQUE NOT NULL        -- "acme-corp"
  name            text NOT NULL
  email           text NOT NULL               -- billing contact
  plan            text NOT NULL               -- "starter" | "pro" | "enterprise"
  status          text NOT NULL               -- "provisioning" | "active" | "suspended" | "cancelled"
  turso_db_name   text NOT NULL               -- for Turso Platform API calls
  turso_db_url    text NOT NULL               -- libsql://... (stored encrypted)
  vercel_project_id text                      -- Vercel project ID
  stripe_customer_id text                     -- Stripe customer ID
  stripe_subscription_id text                 -- Stripe subscription ID
  created_at      timestamp NOT NULL
  updated_at      timestamp NOT NULL

-- Audit trail for provisioning steps
provisioning_logs
  id              uuid PRIMARY KEY
  tenant_id       uuid REFERENCES tenants(id)
  step            text NOT NULL               -- "db_create" | "schema_push" | ...
  status          text NOT NULL               -- "pending" | "success" | "error"
  error           text                        -- error message if failed
  created_at      timestamp NOT NULL

-- Platform admin users (super-admins, not tenant users)
platform_users
  id              uuid PRIMARY KEY
  email           text UNIQUE NOT NULL
  password_hash   text NOT NULL
  role            text NOT NULL               -- "super_admin"
  created_at      timestamp NOT NULL

-- Stripe webhook event log (idempotency)
stripe_events
  id              text PRIMARY KEY            -- Stripe event ID
  type            text NOT NULL
  processed_at    timestamp NOT NULL
```

### Tenant database (1 per customer)

```sql
-- Tenant users (the customer's end-users)
users
  id              uuid PRIMARY KEY
  email           text UNIQUE NOT NULL
  password_hash   text NOT NULL
  salt            text NOT NULL
  role            text NOT NULL               -- "admin" | "member" | "viewer"
  is_verified     boolean DEFAULT false
  last_login      timestamp
  created_at      timestamp NOT NULL
  updated_at      timestamp NOT NULL

-- Tenant-specific configuration
config
  key             text PRIMARY KEY
  value           text NOT NULL               -- JSON serialized
  updated_at      timestamp NOT NULL

-- Example config keys:
--   "branding"     → { primaryColor, logo, fontFamily }
--   "plan_limits"  → { maxUsers, maxStorage, features[] }
--   "custom_domain" → { domain, verified }
--   "i18n"         → { defaultLocale, availableLocales[] }

-- Refresh token store
refresh_tokens
  id              uuid PRIMARY KEY
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE
  token_hash      text NOT NULL               -- sha256 of the actual token
  expires_at      timestamp NOT NULL
  created_at      timestamp NOT NULL
  revoked_at      timestamp                   -- null = still valid

-- Audit log
audit_log
  id              uuid PRIMARY KEY
  user_id         uuid                        -- null for system events
  action          text NOT NULL               -- "login" | "config_update" | ...
  target          text                        -- resource affected
  metadata        text                        -- JSON
  ip_address      text
  created_at      timestamp NOT NULL
```

---

## Authentication system

### Token architecture

Shipyard uses a **dual-token JWT system**:

- **Access token** — short-lived (15 min), signed HS256, contains `{ sub, role, tenantSlug }`
- **Refresh token** — long-lived (30 days), opaque, stored as hash in DB

```
Client                    Server
  │                          │
  ├─▶ POST /auth/login ──────▶
  │      { email, password }  │ 1. Verify password (PBKDF2)
  │                          │ 2. Generate access token (JWT HS256, 15m)
  │                          │ 3. Generate refresh token (random bytes)
  │                          │ 4. Store hash(refresh) in DB
  │◀── { accessToken } ───────┤ 5. Set refresh token in httpOnly cookie
  │                          │
  │   (15 minutes later)     │
  │                          │
  ├─▶ POST /auth/refresh ────▶
  │      Cookie: refreshToken │ 1. Read refresh token from cookie
  │                          │ 2. Verify hash exists in DB, not expired
  │                          │ 3. Rotate: delete old, create new refresh token
  │◀── { accessToken } ───────┤ 4. Return new access token
  │                          │
  ├─▶ GET /api/dashboard ────▶
  │      Authorization: Bearer│ 1. Verify JWT signature + expiry
  │                          │ 2. Extract claims
  │◀── { data } ──────────────┤ 3. Return protected resource
```

### Password hashing

```
PBKDF2-SHA256
  iterations: 100,000
  key length: 32 bytes
  salt: 16 random bytes (per user)
```

Why not bcrypt? PBKDF2 is built into the Web Crypto API — no native dependencies, runs on edge runtimes.

---

## Multi-tenancy model

### Isolation levels

Shipyard uses **deployment-level isolation** + **database-level isolation**:

| Dimension | Approach |
|---|---|
| Database | 1 Turso DB per tenant — no shared tables |
| Code | 1 Vercel project per tenant — independent deploys |
| Secrets | All env vars scoped to the Vercel project |
| Domain | `{slug}.yourapp.com` via Vercel wildcard domain |
| Network | No tenant can reach another tenant's DB |

This is intentionally stricter than row-level isolation (where all tenants share a DB with a `tenant_id` column). The tradeoff: slightly higher operational complexity, but zero risk of data leakage, better performance isolation, and the ability to run different schema versions per tenant.

### Tenant lifecycle

```
stripe_payment
     │
     ▼
  provisioning  ──(error)──▶  failed
     │
     ▼
  deploying  ──(vercel webhook)──▶  active
                                       │
                              ┌────────┴────────┐
                              │                 │
                           suspended        cancelled
                         (payment failed)   (churned)
                              │
                           reactivated ──▶ active
```

### Custom domains (Phase 2)

Tenants can map their own domain to their Vercel project:

1. Tenant adds CNAME in their DNS: `app.theirdomain.com → cname.vercel-dns.com`
2. Platform calls Vercel API to add the domain to the project
3. Vercel provisions SSL automatically
4. Platform verifies DNS propagation and marks domain as active

---

## Request routing

```
platform.yourapp.com     → Vercel Project: shipyard-platform
{slug}.yourapp.com       → Vercel Project: shipyard-tenant-{slug}
app.customdomain.com     → Vercel Project: shipyard-tenant-{slug} (via custom domain)
```

There's no reverse proxy or gateway in the default setup. Vercel handles routing natively. If you need centralized middleware (rate limiting, DDoS protection), put Cloudflare in front.

---

## Security model

| Threat | Mitigation |
|---|---|
| Cross-tenant data access | Separate Turso DBs, no shared credentials |
| Stripe webhook replay | Event ID deduplication in `stripe_events` table |
| JWT tampering | HS256 signature verification on every request |
| Brute force login | Rate limiting on `/auth/login` (IP-based) |
| Stale sessions | Short access token TTL (15m) + refresh rotation |
| Password exposure | PBKDF2, never stored plaintext |
| Env var leakage | Vercel project-scoped env vars, encrypted at rest |
| SQL injection | Drizzle ORM prepared statements |
| XSS | React escaping + Content-Security-Policy header |
