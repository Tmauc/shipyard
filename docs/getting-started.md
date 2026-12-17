# Getting started

## Prerequisites

- **Node.js** 26 (exact version in `.nvmrc`: `nvm install` or `fnm use --install-if-missing` once in the repo)
- **pnpm** 12.22.0 (`npm install -g pnpm@12.22.0`; Node 26 no longer ships corepack). pnpm 9 and 10 cannot read the lockfile.
- **Accounts** you'll need to create (all have free tiers):
  - [Turso](https://turso.tech) — database
  - [Vercel](https://vercel.com) — deployment
  - [Stripe](https://stripe.com) — payments (use test mode)
  - [Resend](https://resend.com) — transactional email

---

## 1. Clone and install

```bash
git clone https://github.com/Tmauc/shipyard.git my-saas
cd my-saas
pnpm install
```

`npm install` fails on purpose (`EBADDEVENGINES`): this repo only supports pnpm.

### Adding and updating dependencies

The install policy lives in `pnpm-workspace.yaml`:

- **Minimum age**: a version must have been published for at least 7 days.
- **Install scripts**: blocked by default. The install fails when a new dependency has one; add it to `allowBuilds` with `false`, or `true` if it does not work without its script.
- **Urgent security fix younger than 7 days**: add the exact `package@version` under `minimumReleaseAgeExclude` in the PR that bumps it, with a comment giving the date to remove it.

---

## 2. Set up external services

### Turso

```bash
# Install Turso CLI
curl -sSfL https://get.tur.so/install.sh | bash

# Log in
turso auth login

# Create the platform database
turso db create my-saas-platform

# Get the connection URL and auth token
turso db show my-saas-platform --url
turso db tokens create my-saas-platform
```

You'll also need a Turso Platform API token for programmatic tenant DB creation:

```bash
turso auth token
```

### Vercel

```bash
# Install Vercel CLI
pnpm add -g vercel

# Log in and get your token
vercel login
# Then go to vercel.com/account/tokens and create a token
```

You'll also need your Vercel team ID:
```bash
vercel teams ls
```

### Stripe

1. Go to [dashboard.stripe.com](https://dashboard.stripe.com)
2. Make sure you're in **Test mode**
3. Create your products and prices (one per plan)
4. Get your API keys from **Developers > API keys**
5. Get your webhook signing secret from **Developers > Webhooks**

For local development, use the Stripe CLI to forward webhooks:
```bash
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

### Resend

1. Create an account at [resend.com](https://resend.com)
2. Create an API key
3. Add and verify your sending domain (or use `onboarding@resend.dev` for testing)

---

## 3. Environment variables

### Platform app

Copy the example file:
```bash
cp apps/platform/.env.example apps/platform/.env.local
```

Fill in:

```bash
# Database
TURSO_PLATFORM_URL="libsql://my-saas-platform-[org].turso.io"
TURSO_PLATFORM_TOKEN="eyJ..."

# Auth (super-admin JWT secret — generate with: openssl rand -base64 32)
JWT_SECRET="your-super-secret-32-char-minimum-string"

# Stripe
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_PRICE_STARTER="price_..."
STRIPE_PRICE_PRO="price_..."
STRIPE_PRICE_ENTERPRISE="price_..."

# Turso Platform API (for creating tenant databases)
TURSO_API_TOKEN="your-turso-platform-api-token"
TURSO_ORG="your-turso-org-slug"

# Vercel API (for creating tenant deployments)
VERCEL_TOKEN="your-vercel-token"
VERCEL_TEAM_ID="team_..."
VERCEL_TENANT_REPO="Tmauc/shipyard"  # or your fork

# Resend
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="hello@yourdomain.com"

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_TENANT_DOMAIN="localhost"  # prod: yourapp.com
```

### Tenant template

```bash
cp apps/tenant-template/.env.example apps/tenant-template/.env.local
```

For local development, manually create a test tenant DB and fill in:

```bash
# Database (set per-tenant by provisioning, here for local dev)
TURSO_URL="libsql://my-test-tenant-[org].turso.io"
TURSO_TOKEN="eyJ..."

# Auth
JWT_SECRET="tenant-specific-secret-32-char-min"

# Tenant config
TENANT_SLUG="test-tenant"
NEXT_PUBLIC_APP_URL="http://localhost:3001"
```

---

## 4. Set up the platform database

```bash
# Push the platform schema to your Turso DB
pnpm --filter platform db:push

# (Optional) Seed with a super-admin user
pnpm --filter platform db:seed
```

The seed script will output your super-admin credentials.

---

## 5. Run locally

```bash
# Run platform + tenant in parallel
pnpm dev

# Or individually
pnpm --filter platform dev      # http://localhost:3000
pnpm --filter tenant-template dev  # http://localhost:3001
```

---

## 6. Test the provisioning flow locally

With the platform running:

1. Start Stripe CLI webhook forwarding:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```

2. Visit `http://localhost:3000/pricing`

3. Click a plan → Stripe Checkout (use test card `4242 4242 4242 4242`)

4. After payment, watch the console. The webhook fires `provisionTenant()`:
   - A new Turso DB is created
   - A new Vercel project is created and deployed
   - A welcome email is sent (check Resend dashboard)

5. Visit `http://localhost:3000/admin` to see the new tenant in the super-admin panel

> **Note:** Vercel deployments take 30–60 seconds. The tenant URL won't be live until deployment completes.

---

## 7. Create a tenant manually (for development)

You can provision a tenant without going through Stripe:

```bash
pnpm --filter platform provision:test --email test@example.com --plan starter --slug test-corp
```

This runs the same `provisionTenant()` function but bypasses Stripe. Useful for rapid iteration on the tenant template.

---

## 8. Deploying to production

### Deploy the platform

```bash
vercel --cwd apps/platform
```

Vercel reads the pnpm version from `devEngines.packageManager` and the Node.js version from `engines.node`, both in the root `package.json`: no setting to change.

Set all environment variables in the Vercel project settings. Use production values (not test mode) for Stripe.

### Configure the Stripe webhook endpoint

In Stripe dashboard > Developers > Webhooks:
- Endpoint URL: `https://your-platform.vercel.app/api/webhooks/stripe`
- Events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `invoice.payment_succeeded`

### Configure your domain

Add a wildcard domain to your Vercel platform project:
- `*.yourapp.com` → your Vercel platform project (for tenant subdomains)
- `yourapp.com` → your Vercel platform project (for the platform itself)

In your DNS provider, add:
```
*.yourapp.com  CNAME  cname.vercel-dns.com
yourapp.com    A      76.76.21.21
```

Update `NEXT_PUBLIC_TENANT_DOMAIN` to `yourapp.com` and redeploy.

---

## Troubleshooting

**Webhook not firing locally**
Make sure Stripe CLI is running: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Check that `STRIPE_WEBHOOK_SECRET` matches the secret output by Stripe CLI (starts with `whsec_`).

**Tenant DB creation fails**
Verify your `TURSO_API_TOKEN` and `TURSO_ORG`. Test with: `curl -H "Authorization: Bearer $TURSO_API_TOKEN" https://api.turso.tech/v1/organizations/$TURSO_ORG/databases`

**Vercel deployment fails**
Check that `VERCEL_TOKEN` has the right permissions and `VERCEL_TEAM_ID` is correct. The token needs project create + deploy permissions.

**TypeScript errors after install**
Run `pnpm build --filter packages/*` first to generate package types before building the apps.
