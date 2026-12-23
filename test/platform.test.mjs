import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { join } from "node:path";
import {
  assertCatalogsMatch,
  assertRedirectTo,
  assertStylesheetLoads,
  createTestWorkspace,
  hashPassword,
  openDb,
  parseSetCookies,
  pushSchema,
  signJwt,
  signStripeWebhook,
  startNextApp,
} from "./helpers.mjs";

const JWT_SECRET = "platform-test-secret-0123456789abcdef";
const OTHER_SECRET = "other-wrong-secret-fedcba9876543210";
const STRIPE_SECRET = "sk_test_fabricated_no_network_calls";
const WEBHOOK_SECRET = "whsec_fabricated_local_test_secret";

const SUPER_ADMIN_EMAIL = "superadmin@example.test";
const SUPER_ADMIN_PASSWORD = "Correct-Horse-Battery-1!";

describe("platform app", () => {
  let ws;
  let db;
  let server;
  let baseUrl;

  before(async () => {
    ws = createTestWorkspace("platform");
    const dbPath = join(ws.dir, "platform.db");
    const dbUrl = `file:${dbPath}`;

    await pushSchema("platform", dbUrl, ws.env);

    db = openDb(dbUrl);
    const now = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO platform_users (id, email, password_hash, role, created_at)
            VALUES (?, ?, ?, ?, ?)`,
      args: [
        "00000000-0000-4000-8000-000000000001",
        SUPER_ADMIN_EMAIL,
        hashPassword(SUPER_ADMIN_PASSWORD),
        "super_admin",
        now,
      ],
    });
    await db.execute({
      sql: `INSERT INTO tenants (id, slug, name, email, plan, status, turso_db_name, turso_db_url, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        "00000000-0000-4000-8000-000000000010",
        "acme-corp",
        "Acme Corp",
        "owner@acme.test",
        "pro",
        "active",
        "db-acme-corp",
        "file:unused.db",
        now,
        now,
      ],
    });

    server = await startNextApp({
      app: "platform",
      readyPath: "/login",
      env: {
        ...ws.env,
        TURSO_PLATFORM_URL: dbUrl,
        JWT_SECRET,
        STRIPE_SECRET_KEY: STRIPE_SECRET,
        STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
      },
    });
    baseUrl = server.baseUrl;
  });

  after(async () => {
    try {
      await server?.stop();
    } finally {
      db?.close();
      ws?.cleanup();
    }
  });

  test("public landing and login pages answer 200 with real content and compiled CSS", async () => {
    const home = await fetch(`${baseUrl}/`, { redirect: "manual" });
    assert.equal(home.status, 200);
    const homeHtml = await home.text();
    assert.match(homeHtml, /<html[^>]*lang="en"/);
    assert.ok(homeHtml.includes("Ship your SaaS"));
    assert.ok(homeHtml.includes("Start building"));
    assert.ok(homeHtml.includes("Starter"));
    assert.ok(homeHtml.includes("Enterprise"));
    await assertStylesheetLoads(baseUrl, homeHtml);

    const login = await fetch(`${baseUrl}/login`, { redirect: "manual" });
    assert.equal(login.status, 200);
    const loginHtml = await login.text();
    assert.match(loginHtml, /<html[^>]*lang="en"/);
    assert.ok(loginHtml.includes("Admin Login"));
  });

  test("en and fr message catalogs share the same non-empty key structure", () => {
    // Note: HTTP locale switching for fr is not wired up in apps/platform
    // (i18n/routing.ts is unused and request.ts defaults requestLocale to "en").
    assertCatalogsMatch("platform");
  });

  test("admin page and API routes reject missing, forged, expired, and under-privileged sessions", async () => {
    const wrongSecret = signJwt(
      { sub: "u1", role: "super_admin", email: SUPER_ADMIN_EMAIL },
      OTHER_SECRET
    );
    const expired = signJwt(
      { sub: "u1", role: "super_admin", email: SUPER_ADMIN_EMAIL },
      JWT_SECRET,
      { expiresInSeconds: -60 }
    );
    const nonSuperAdmin = signJwt(
      { sub: "u2", role: "admin", email: "member@example.test" },
      JWT_SECRET
    );

    const cases = [
      ["no session", {}],
      ["wrong secret", { cookie: `shipyard_access=${wrongSecret}` }],
      ["expired token", { cookie: `shipyard_access=${expired}` }],
      ["wrong role", { cookie: `shipyard_access=${nonSuperAdmin}` }],
    ];

    for (const [label, headers] of cases) {
      const pageRes = await fetch(`${baseUrl}/admin`, {
        headers,
        redirect: "manual",
      });
      assertRedirectTo(pageRes, "/login", `/admin (${label})`);
      const pageBody = await pageRes.text();
      assert.ok(
        !pageBody.includes("acme-corp"),
        `/admin (${label}): redirect body must not leak tenant slug`
      );
      assert.ok(
        !pageBody.includes("owner@acme.test"),
        `/admin (${label}): redirect body must not leak tenant email`
      );

      const statsRes = await fetch(`${baseUrl}/api/admin/stats`, { headers });
      assert.equal(statsRes.status, 401, `/api/admin/stats (${label})`);

      const tenantsRes = await fetch(`${baseUrl}/api/admin/tenants`, { headers });
      assert.equal(tenantsRes.status, 401, `/api/admin/tenants (${label})`);

      const suspendRes = await fetch(`${baseUrl}/api/admin/tenants/acme-corp/suspend`, {
        method: "POST",
        headers,
      });
      assert.equal(suspendRes.status, 401, `/api/admin/tenants/acme-corp/suspend (${label})`);

      const reactivateRes = await fetch(`${baseUrl}/api/admin/tenants/acme-corp/reactivate`, {
        method: "POST",
        headers,
      });
      assert.equal(reactivateRes.status, 401, `/api/admin/tenants/acme-corp/reactivate (${label})`);
    }
  });

  test("platform login refuses wrong password and valid super_admin session unlocks admin views", async () => {
    const bad = await fetch(`${baseUrl}/api/auth`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: SUPER_ADMIN_EMAIL, password: "wrong-password" }),
    });
    assert.equal(bad.status, 401);
    assert.equal(parseSetCookies(bad).has("shipyard_access"), false);

    const ok = await fetch(`${baseUrl}/api/auth`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: SUPER_ADMIN_EMAIL, password: SUPER_ADMIN_PASSWORD }),
    });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.user.email, SUPER_ADMIN_EMAIL);
    assert.equal(body.user.role, "super_admin");
    assert.ok(body.accessToken);

    const cookies = parseSetCookies(ok);
    const access = cookies.get("shipyard_access");
    assert.ok(access, "expected shipyard_access cookie");
    assert.equal(access.attrs.get("httponly"), true);
    assert.equal(access.attrs.get("secure"), true);
    assert.equal(String(access.attrs.get("samesite")).toLowerCase(), "lax");
    assert.equal(access.attrs.get("path"), "/");
    assert.equal(access.attrs.get("max-age"), String(7 * 24 * 60 * 60));

    const authHeader = { cookie: `shipyard_access=${access.value}` };
    const adminPage = await fetch(`${baseUrl}/admin`, {
      headers: authHeader,
      redirect: "manual",
    });
    assert.equal(adminPage.status, 200);
    const html = await adminPage.text();
    assert.ok(html.includes("Active Tenants"));
    assert.ok(html.includes("acme-corp"));

    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, { headers: authHeader });
    assert.equal(statsRes.status, 200);
    const stats = await statsRes.json();
    assert.equal(stats.totalTenants, 1);
    assert.equal(stats.activeTenants, 1);

    const listRes = await fetch(`${baseUrl}/api/admin/tenants`, { headers: authHeader });
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.total, 1);
    assert.equal(list.tenants[0].slug, "acme-corp");
  });

  test("stripe webhook rejects missing/invalid signatures and deduplicates a valid signed event without provisioning", async () => {
    const payload = JSON.stringify({
      id: "evt_fabricated_001",
      object: "event",
      api_version: "2025-02-24.acacia",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_fabricated_001",
          object: "checkout.session",
          // Missing metadata stops the handler before provisionTenant() so no external calls happen.
          metadata: {},
        },
      },
    });

    const missing = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
    });
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).error, "Missing signature");

    const wrongSig = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signStripeWebhook(payload, "whsec_wrong_secret"),
      },
      body: payload,
    });
    assert.equal(wrongSig.status, 400);
    assert.equal((await wrongSig.json()).error, "Invalid signature");

    const tampered = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signStripeWebhook(payload, WEBHOOK_SECRET),
      },
      body: payload.replace("evt_fabricated_001", "evt_fabricated_tampered"),
    });
    assert.equal(tampered.status, 400);

    const validHeaders = {
      "content-type": "application/json",
      "stripe-signature": signStripeWebhook(payload, WEBHOOK_SECRET),
    };
    const accepted = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: validHeaders,
      body: payload,
    });
    assert.equal(accepted.status, 200);
    assert.deepEqual(await accepted.json(), { received: true });

    const replay = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: "POST",
      headers: validHeaders,
      body: payload,
    });
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), { received: true, deduplicated: true });

    const stored = await db.execute({
      sql: "SELECT id, type FROM stripe_events WHERE id = ?",
      args: ["evt_fabricated_001"],
    });
    assert.equal(stored.rows.length, 1);
    assert.equal(stored.rows[0].type, "checkout.session.completed");
  });

  test("platform logout supports POST only and clears auth cookies", async () => {
    const getRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "GET",
      redirect: "manual",
    });
    assert.equal(getRes.status, 405, "GET /api/auth/logout must be rejected");

    const token = signJwt(
      { sub: "00000000-0000-4000-8000-000000000001", role: "super_admin", email: SUPER_ADMIN_EMAIL },
      JWT_SECRET
    );
    const postRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: `shipyard_access=${token}` },
      redirect: "manual",
    });
    assertRedirectTo(postRes, "/login", "POST /api/auth/logout");
    const cleared = parseSetCookies(postRes);
    assert.equal(cleared.get("shipyard_access")?.value, "");
    assert.equal(cleared.get("shipyard_refresh")?.value, "");
  });

  test("admin tenants API applies status, plan, and search filters and bounds pagination", async () => {
    const now = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO tenants (id, slug, name, email, plan, status, turso_db_name, turso_db_url, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        "00000000-0000-4000-8000-000000000011",
        "beta-org",
        "Beta Org",
        "owner@beta.test",
        "starter",
        "suspended",
        "db-beta-org",
        "file:unused-beta.db",
        now,
        now,
      ],
    });

    const token = signJwt(
      { sub: "00000000-0000-4000-8000-000000000001", role: "super_admin", email: SUPER_ADMIN_EMAIL },
      JWT_SECRET
    );
    const authHeader = { cookie: `shipyard_access=${token}` };

    try {
      const byStatus = await (await fetch(`${baseUrl}/api/admin/tenants?status=suspended`, { headers: authHeader })).json();
      assert.equal(byStatus.total, 1);
      assert.deepEqual(byStatus.tenants.map((t) => t.slug), ["beta-org"]);

      const byPlan = await (await fetch(`${baseUrl}/api/admin/tenants?plan=starter`, { headers: authHeader })).json();
      assert.equal(byPlan.total, 1);
      assert.deepEqual(byPlan.tenants.map((t) => t.slug), ["beta-org"]);

      const byQuery = await (await fetch(`${baseUrl}/api/admin/tenants?q=acme`, { headers: authHeader })).json();
      assert.equal(byQuery.total, 1);
      assert.deepEqual(byQuery.tenants.map((t) => t.slug), ["acme-corp"]);

      const lowBounds = await (await fetch(`${baseUrl}/api/admin/tenants?page=-5&limit=0`, { headers: authHeader })).json();
      assert.equal(lowBounds.page, 1);
      assert.equal(lowBounds.limit, 1);

      const badBounds = await (await fetch(`${baseUrl}/api/admin/tenants?page=abc&limit=9999`, { headers: authHeader })).json();
      assert.equal(badBounds.page, 1);
      assert.equal(badBounds.limit, 100);
    } finally {
      await db.execute({
        sql: "DELETE FROM tenants WHERE id = ?",
        args: ["00000000-0000-4000-8000-000000000011"],
      });
    }
  });

  test("stripe webhook releases failed event claim for retry and deduplicates concurrent succeeded deliveries", async () => {
    const failPayload = JSON.stringify({
      id: "evt_retry_after_failure_001",
      object: "event",
      api_version: "2025-02-24.acacia",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_retry_001",
          object: "checkout.session",
          customer: "cus_retry_001",
          subscription: "sub_retry_001",
          metadata: {
            tenantSlug: "retry-corp",
            plan: "pro",
            email: "retry@example.test",
          },
        },
      },
    });
    const failHeaders = {
      "content-type": "application/json",
      "stripe-signature": signStripeWebhook(failPayload, WEBHOOK_SECRET),
    };

    try {
      const first = await fetch(`${baseUrl}/api/webhooks/stripe`, {
        method: "POST",
        headers: failHeaders,
        body: failPayload,
      });
      assert.equal(first.status, 500);

      const storedAfterFail = await db.execute({
        sql: "SELECT id FROM stripe_events WHERE id = ?",
        args: ["evt_retry_after_failure_001"],
      });
      assert.equal(storedAfterFail.rows.length, 0, "failed event must not stay recorded");

      const retry = await fetch(`${baseUrl}/api/webhooks/stripe`, {
        method: "POST",
        headers: failHeaders,
        body: failPayload,
      });
      assert.equal(retry.status, 500, "retry of failed event must be reprocessed");
    } finally {
      await db.execute({
        sql: "DELETE FROM provisioning_logs WHERE tenant_id IN (SELECT id FROM tenants WHERE slug = ?)",
        args: ["retry-corp"],
      });
      await db.execute({
        sql: "DELETE FROM tenants WHERE slug = ?",
        args: ["retry-corp"],
      });
      await db.execute({
        sql: "DELETE FROM stripe_events WHERE id = ?",
        args: ["evt_retry_after_failure_001"],
      });
    }

    // Concurrent deliveries of a succeeding event: processed once, deduplicated thereafter.
    const okPayload = JSON.stringify({
      id: "evt_concurrent_ok_001",
      object: "event",
      api_version: "2025-02-24.acacia",
      type: "invoice.payment_failed",
      data: {
        object: {
          id: "in_test_001",
          object: "invoice",
          customer: "cus_missing_noop",
        },
      },
    });
    const okHeaders = {
      "content-type": "application/json",
      "stripe-signature": signStripeWebhook(okPayload, WEBHOOK_SECRET),
    };
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/webhooks/stripe`, { method: "POST", headers: okHeaders, body: okPayload }),
      fetch(`${baseUrl}/api/webhooks/stripe`, { method: "POST", headers: okHeaders, body: okPayload }),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    const bodies = [await r1.json(), await r2.json()];
    assert.equal(bodies.filter((b) => b.deduplicated === true).length, 1);
    assert.equal(bodies.filter((b) => b.deduplicated !== true).length, 1);

    await db.execute({
      sql: "DELETE FROM stripe_events WHERE id = ?",
      args: ["evt_concurrent_ok_001"],
    });
  });
});
