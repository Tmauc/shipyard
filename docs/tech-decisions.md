# Tech decisions

Every technology choice in Shipyard was deliberate. Here's the reasoning, the alternatives considered, and the honest trade-offs.

---

## Next.js 16 (App Router)

**Why**

App Router gives us React Server Components, which are a natural fit for multi-tenant apps: per-request data fetching without client-side waterfalls, layouts that share state efficiently, and streaming for progressive rendering. The file-system router maps cleanly to our URL structure.

Critically, Vercel is the deployment target for tenant apps, and Next.js + Vercel is the most polished DX in that space — instant deploys, automatic branch previews, Edge Functions, ISR. This combination eliminates an entire category of DevOps concerns.

Next.js 16 specifically: React 19 support (new hooks, form actions, optimistic UI), improved caching model, and partial prerendering.

**Trade-offs**

- Tight coupling to Vercel for the optimal experience. You can run on any Node host, but you lose some DX.
- App Router has a steeper learning curve than Pages Router, especially around caching semantics.
- React 19 is still new. Some third-party libraries haven't fully migrated.

**Alternatives considered**

- **Remix** — excellent data loading model, but ecosystem is smaller and Vercel DX is better for Next.js.
- **SvelteKit** — lighter, but the React ecosystem (UI libraries, auth, etc.) is more mature for this use case.
- **tRPC + separate frontend** — more flexible but significantly more boilerplate for a template.

---

## Turso (libsql)

**Why**

Turso is the core enabler of Shipyard's multi-tenant architecture. Two features make it uniquely suited:

1. **Turso Platform API** — programmatic database creation. One API call creates a new isolated database in seconds. This is what makes `provisionTenant()` possible without any pre-provisioned database pool.

2. **Per-database pricing** — Turso's free tier includes 500 databases. Even their paid tiers are priced per database-GB, not per database instance. Running 1,000 tenants doesn't mean paying for 1,000 database servers.

3. **libsql + edge** — Turso uses the HTTP protocol for queries, making it compatible with Vercel Edge Functions and Cloudflare Workers without a connection pool.

4. **SQLite semantics** — simple, well-understood, zero configuration. No connection strings with host/port/user/password to manage.

**Trade-offs**

- Turso is a managed service — you can't self-host it (easily). Vendor lock-in is real.
- SQLite doesn't support all PostgreSQL features (e.g., full-text search is limited, no native JSON operators).
- Write concurrency is lower than PostgreSQL in theory, but for per-tenant databases, each DB only handles one tenant's writes. Concurrency is a non-issue.
- Turso's Platform API is a newer product — treat it as a dependency with some operational risk.

**Alternatives considered**

- **PlanetScale / Neon (row-level multi-tenancy)** — add a `tenant_id` column to every table, scope all queries. Simple operationally, but fundamentally weaker isolation. Data leakage risk if you miss a WHERE clause. Performance interference between tenants.
- **Supabase per tenant** — full PostgreSQL isolation, excellent DX. But Supabase projects take much longer to provision (minutes, not seconds) and cost significantly more per project.
- **CockroachDB** — serverless, scales well. But multi-tenant provisioning isn't a first-class feature and cost per tenant is higher.
- **SQLite local files** — maximum simplicity, no external dependency. But doesn't work with serverless edge deployments and has no managed backup/replication.

---

## Drizzle ORM

**Why**

Drizzle is the right ORM for this stack for three reasons:

1. **Type-safe without code generation** — the schema is TypeScript. Queries are fully typed. No `prisma generate` step, no out-of-sync generated files.
2. **Lightweight** — no runtime bloat. Important for Edge Functions where bundle size matters.
3. **Two-schema model** — Drizzle makes it trivial to define separate schemas for the platform DB and the tenant DB, each with their own migration configuration.

`drizzle-kit push` is the right choice for tenant DB setup: it applies the schema directly without a migrations table, which is exactly what you want when provisioning a fresh database.

**Trade-offs**

- Drizzle is less mature than Prisma. Some rough edges in the API.
- `drizzle-kit push` skips migration history. This is fine for tenant provisioning but means you need a separate migration strategy for schema evolution across existing tenants (see roadmap Phase 3).
- Fewer community resources than Prisma.

**Alternatives considered**

- **Prisma** — more mature ecosystem, better DX for simple CRUD. But the generated client adds significant bundle size, and the shadow database requirement for migrations is awkward with Turso.
- **Kysely** — excellent type-safety, SQL-first. More verbose than Drizzle for schema definitions.
- **Raw SQL** — maximum control, but loses type safety at query boundaries.

---

## Vercel (tenant deployment)

**Why**

Vercel is used for tenant deployments specifically because of its **Projects API**. Creating a deployment for a new tenant is one `POST /v13/deployments` call. Vercel handles:

- Building the Next.js app
- Serving at `{project}.vercel.app`
- Automatic SSL
- Edge network CDN
- Per-deployment rollback

No other managed platform offers this combination of programmatic deployment + Next.js optimization + per-project env var management at this price point.

**Trade-offs**

- Hard dependency on Vercel. Migrating off is a significant effort.
- Vercel's free/hobby tier has deployment limits. Production SaaS with many tenants requires a Pro account or above.
- Deployment time (30-60s build time) creates a latency between payment and tenant availability. Mitigated by sending a "provisioning in progress" email immediately.

**Alternatives considered**

- **Fly.io** — programmatic deployment via API, Docker-based. More flexible, but no native Next.js optimization and higher ops complexity.
- **Railway** — similar to Vercel, good API. Less polished for Next.js.
- **AWS Amplify / App Runner** — enterprise-grade but significantly higher complexity.
- **Self-hosted k8s** — maximum control, but an entirely different operational model. Not appropriate for a template.

---

## Stripe

**Why**

Stripe is the default choice for payments in 2024 for good reasons:

- Best-in-class developer experience. The docs, the API, the dashboard are all excellent.
- Stripe Checkout handles the entire payment UI, including localization, 3D Secure, and Apple/Google Pay.
- Webhooks are reliable and well-documented.
- Stripe Billing Portal gives tenants self-service subscription management with zero UI work on our side.
- Test mode + Stripe CLI makes local development straightforward.

**Trade-offs**

- 2.9% + $0.30 per transaction. Not the cheapest option for high volume.
- US-centric by default. International payments work, but require additional configuration.
- Chargebacks favor the customer. Implement proper fraud controls for high-risk verticals.

**Alternatives considered**

- **Paddle** — handles VAT/tax automatically (huge for B2B in EU). Good option if your primary market is European businesses. Less developer-friendly than Stripe.
- **LemonSqueezy** — similar to Paddle, simpler. Less mature.
- **Lygon / Adyen** — enterprise-focused, overkill for a template.
- **Direct bank transfers** — cheaper, but terrible UX and no recurring billing.

---

## JWT (HS256) over sessions

**Why**

We chose JWT for tenant auth specifically because of the **deployment isolation model**. Each tenant is a separate Vercel deployment with its own database. With session-based auth, you'd need:

1. A shared session store (Redis) accessible by all tenant deployments, OR
2. Sticky sessions (breaks horizontal scaling on serverless), OR
3. A session DB per tenant (doubles the DB usage)

JWT with HS256 eliminates this problem: the JWT is self-contained and verified using a per-tenant `JWT_SECRET` env var. No shared infrastructure needed. Each tenant deployment is fully autonomous.

The 15-minute access token TTL + refresh rotation means compromised tokens are short-lived and refresh tokens can be revoked if needed.

**Trade-offs**

- Can't instantly revoke access tokens (only refresh tokens). The 15-minute window is acceptable for most apps; reduce TTL if your threat model requires faster revocation.
- JWT size is larger than a session cookie ID. Adds a few hundred bytes to every API request header.
- HS256 means the signing secret must stay secret. If it leaks, all tokens for that tenant are compromised. Mitigated by per-tenant secrets.

**Alternatives considered**

- **NextAuth.js** — excellent for OAuth-heavy apps. Overkill for simple email/password auth and adds complexity for the multi-tenant DB model.
- **Lucia** — lightweight, type-safe sessions. Would work well, but requires a shared session store for our deployment model.
- **Clerk / Auth0** — managed auth services. Great DX, but add external dependencies and per-MAU costs that accumulate at scale.

---

## PBKDF2 over bcrypt/argon2

**Why**

PBKDF2-SHA256 is built into the Web Crypto API (`crypto.subtle.deriveBits`), which is available in all runtimes we target: Node.js, Vercel Edge Functions, Cloudflare Workers. No native dependencies, no build-time complexity.

bcrypt and argon2 require native Node.js bindings, which:
- Don't work in Edge runtimes
- Require recompilation for each target platform
- Add complexity to Docker/serverless deployments

At 100,000 iterations, PBKDF2-SHA256 is sufficiently slow (~100ms) to resist brute force attacks.

**Trade-offs**

- Argon2id is the current gold standard for password hashing (winner of the Password Hashing Competition). It's memory-hard, which makes GPU attacks more expensive than PBKDF2. If you're not targeting edge runtimes, consider migrating to argon2id.
- bcrypt has a 72-character password limit. Not a concern with PBKDF2.

---

## Resend over SendGrid / Postmark / SES

**Why**

- React Email integration is first-class. Writing email templates as React components is a dramatically better DX than HTML strings or MJML.
- Simple API, generous free tier (3,000 emails/month).
- Modern, developer-focused product with good deliverability.
- next-intl integration via React Email is straightforward.

**Trade-offs**

- Smaller ecosystem than SendGrid or SES.
- Less granular deliverability analytics than Postmark.
- For high-volume transactional email (millions/month), SES is significantly cheaper.

**Alternatives considered**

- **SendGrid** — market leader, excellent deliverability. But the DX is dated and React Email integration requires more glue.
- **Postmark** — best-in-class deliverability analytics. Good option if deliverability is critical. React Email is supported.
- **AWS SES** — cheapest at scale ($0.10/1,000 emails). But setup is complex (DNS, DKIM, DMARC) and no React Email native integration.

---

## Tailwind CSS v4

**Why**

Tailwind v4 ships CSS-native configuration (no `tailwind.config.js`), faster builds via Lightning CSS, and improved performance. The `@theme` directive in CSS is cleaner than a JS config for design tokens.

Combined with `packages/ui`, it gives us a consistent design system shared across platform and tenant apps without a build-step dependency.

**Trade-offs**

- v4 is newer; some community plugins haven't migrated yet.
- CSS-native config is a learning curve for teams used to v3.

---

## next-intl over react-i18next

**Why**

next-intl is built specifically for Next.js App Router. It supports React Server Components natively, meaning translations are resolved server-side without client-side hydration overhead. The routing integration (locale in path or negotiated from headers) is first-class.

**Trade-offs**

- Tighter coupling to Next.js than react-i18next.
- Smaller community than react-i18next.
