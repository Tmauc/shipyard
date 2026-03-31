# API Reference

All API routes return JSON. Errors follow the format:
```json
{ "error": "Human-readable message", "code": "MACHINE_READABLE_CODE" }
```

Auth-protected routes require `Authorization: Bearer <accessToken>` unless noted.

---

## Platform API

Base URL: `https://platform.yourapp.com`

### Auth (super-admin)

#### `POST /api/auth/login`

Authenticate a super-admin user.

**Request**
```json
{
  "email": "admin@yourapp.com",
  "password": "secret"
}
```

**Response** `200`
```json
{
  "accessToken": "eyJ..."
}
```
Sets `refreshToken` cookie (httpOnly, Secure, SameSite=Strict).

**Errors**
- `401` — invalid credentials
- `429` — too many attempts

---

#### `POST /api/auth/refresh`

Rotate the refresh token and get a new access token.

**Request** — no body, reads `refreshToken` cookie

**Response** `200`
```json
{
  "accessToken": "eyJ..."
}
```

**Errors**
- `401` — refresh token missing, expired, or revoked

---

#### `POST /api/auth/logout`

Revoke the refresh token.

**Request** — no body

**Response** `204` — no content

---

### Checkout

#### `POST /api/checkout`

Create a Stripe Checkout Session for a plan.

**Request**
```json
{
  "plan": "pro",
  "email": "customer@example.com"
}
```

**Response** `200`
```json
{
  "url": "https://checkout.stripe.com/pay/cs_test_..."
}
```

Redirect the user to `url`. On success, Stripe redirects to `/checkout/success?session_id={CHECKOUT_SESSION_ID}`.

**Errors**
- `400` — invalid plan
- `500` — Stripe API error

---

#### `POST /api/billing/portal`  🔒

Create a Stripe Billing Portal session for a tenant to manage their subscription.

**Request**
```json
{
  "tenantSlug": "acme-corp"
}
```

**Response** `200`
```json
{
  "url": "https://billing.stripe.com/session/..."
}
```

**Errors**
- `404` — tenant not found
- `400` — tenant has no Stripe customer ID

---

### Webhooks

#### `POST /api/webhooks/stripe`

Stripe webhook receiver. Do not call this directly.

**Headers required**
```
Stripe-Signature: t=...,v1=...
```

**Handled events**

| Event | Action |
|---|---|
| `checkout.session.completed` | Calls `provisionTenant()` |
| `customer.subscription.updated` | Updates tenant plan + status |
| `customer.subscription.deleted` | Suspends tenant |
| `invoice.payment_failed` | Marks tenant `payment_failed`, sends email |
| `invoice.payment_succeeded` | Reactivates suspended tenant |

**Response** `200` — always (Stripe needs 200 or it retries)

All events are deduplicated via `stripe_events` table.

---

#### `POST /api/webhooks/vercel`

Vercel deployment status receiver.

**Handled events**

| Event | Action |
|---|---|
| `deployment.succeeded` | Sets tenant status to `active` |
| `deployment.failed` | Sets tenant status to `deploy_failed`, alerts super-admin |

---

### Admin (super-admin only 🔒)

All `/api/admin/*` routes require a valid super-admin JWT.

#### `GET /api/admin/tenants`

List all tenants.

**Query params**
- `page` (default: 1)
- `limit` (default: 20, max: 100)
- `status` — filter: `provisioning | active | suspended | cancelled`
- `plan` — filter: `starter | pro | enterprise`
- `q` — search by slug or email

**Response** `200`
```json
{
  "tenants": [
    {
      "id": "uuid",
      "slug": "acme-corp",
      "name": "Acme Corp",
      "email": "billing@acme.com",
      "plan": "pro",
      "status": "active",
      "createdAt": "2024-01-15T10:00:00Z"
    }
  ],
  "total": 142,
  "page": 1,
  "limit": 20
}
```

---

#### `GET /api/admin/tenants/:slug`

Get detailed info for a single tenant.

**Response** `200`
```json
{
  "id": "uuid",
  "slug": "acme-corp",
  "name": "Acme Corp",
  "email": "billing@acme.com",
  "plan": "pro",
  "status": "active",
  "tursoDatabaseName": "db-acme-corp",
  "vercelProjectId": "prj_...",
  "stripeCustomerId": "cus_...",
  "stripeSubscriptionId": "sub_...",
  "createdAt": "2024-01-15T10:00:00Z",
  "provisioningLog": [
    {
      "step": "db_create",
      "status": "success",
      "createdAt": "2024-01-15T10:00:05Z"
    },
    ...
  ]
}
```

---

#### `POST /api/admin/tenants/:slug/suspend`

Suspend a tenant (disables their app login).

**Response** `200`
```json
{ "status": "suspended" }
```

---

#### `POST /api/admin/tenants/:slug/reactivate`

Reactivate a suspended tenant.

**Response** `200`
```json
{ "status": "active" }
```

---

#### `POST /api/admin/tenants/:slug/reprovision`

Retry failed provisioning steps for a tenant.

**Request**
```json
{
  "steps": ["db_create", "vercel_deploy"]  // optional, defaults to all failed steps
}
```

**Response** `202`
```json
{ "message": "Reprovisioning started" }
```

---

#### `GET /api/admin/stats`

Platform-wide statistics.

**Response** `200`
```json
{
  "totalTenants": 142,
  "activeTenants": 128,
  "mrr": 4850,
  "churnRate": 0.023,
  "newTenantsThisMonth": 18,
  "planBreakdown": {
    "starter": 60,
    "pro": 55,
    "enterprise": 13
  }
}
```

---

## Tenant API

Base URL: `https://{slug}.yourapp.com`

### Auth

#### `POST /api/auth/login`

Same structure as platform login. Returns `accessToken`, sets `refreshToken` cookie.

---

#### `POST /api/auth/refresh`

Same as platform. Rotates refresh token.

---

#### `POST /api/auth/logout`

Revokes refresh token.

---

#### `POST /api/auth/reset-password/request`

Send a password reset email.

**Request**
```json
{ "email": "user@example.com" }
```

**Response** `200` — always (don't leak whether email exists)

---

#### `POST /api/auth/reset-password/confirm`

Complete password reset with token from email.

**Request**
```json
{
  "token": "reset_token_from_email",
  "password": "new-secure-password"
}
```

**Response** `200`
```json
{ "message": "Password updated" }
```

**Errors**
- `400` — token invalid or expired
- `400` — password too weak

---

### Users (admin only 🔒)

#### `GET /api/users`

List users in this tenant.

**Response** `200`
```json
{
  "users": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "role": "member",
      "isVerified": true,
      "lastLogin": "2024-01-15T09:00:00Z",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 5
}
```

---

#### `POST /api/users/invite`

Invite a new user by email.

**Request**
```json
{
  "email": "newuser@example.com",
  "role": "member"
}
```

**Response** `201`
```json
{ "message": "Invite sent" }
```

**Errors**
- `400` — plan user limit reached
- `409` — user already exists

---

#### `PATCH /api/users/:id`

Update a user's role.

**Request**
```json
{ "role": "admin" }
```

**Response** `200`
```json
{ "id": "uuid", "role": "admin" }
```

---

#### `DELETE /api/users/:id`

Deactivate a user.

**Response** `204`

---

### Config (admin only 🔒)

#### `GET /api/config`

Get all tenant configuration.

**Response** `200`
```json
{
  "branding": {
    "primaryColor": "#6366f1",
    "logo": "https://...",
    "fontFamily": "Inter"
  },
  "planLimits": {
    "maxUsers": 10,
    "features": ["analytics", "custom_domain"]
  },
  "i18n": {
    "defaultLocale": "fr",
    "availableLocales": ["fr", "en"]
  }
}
```

---

#### `PATCH /api/config`

Update tenant configuration.

**Request** — partial update, only send keys you want to change
```json
{
  "branding": {
    "primaryColor": "#ef4444"
  }
}
```

**Response** `200` — full updated config

---

### Health

#### `GET /api/health`

Public. No auth required.

**Response** `200`
```json
{
  "status": "ok",
  "db": "ok",
  "version": "1.0.0",
  "uptime": 86400
}
```

**Response** `503` (if DB unreachable)
```json
{
  "status": "error",
  "db": "unreachable"
}
```

---

## Error codes

| Code | Meaning |
|---|---|
| `UNAUTHORIZED` | Missing or invalid auth token |
| `FORBIDDEN` | Valid token but insufficient role |
| `NOT_FOUND` | Resource doesn't exist |
| `VALIDATION_ERROR` | Request body failed validation |
| `PLAN_LIMIT_REACHED` | Action would exceed plan limits |
| `ALREADY_EXISTS` | Resource with that identifier exists |
| `PROVISIONING_FAILED` | Tenant provisioning step failed |
| `STRIPE_ERROR` | Stripe API returned an error |
| `INTERNAL_ERROR` | Unexpected server error |

---

## Rate limits

| Route group | Limit |
|---|---|
| `POST /api/auth/login` | 10 req / 15 min / IP |
| `POST /api/auth/reset-password/request` | 5 req / 1 hour / IP |
| All other auth routes | 30 req / min / user |
| Public API routes | 100 req / min / IP |
| Admin routes | 200 req / min / user |

Exceeded limits return `429 Too Many Requests` with `Retry-After` header.
