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
  startNextApp,
} from "./helpers.mjs";

const JWT_SECRET = "tenant-test-secret-0123456789abcdef";
const OTHER_SECRET = "other-wrong-secret-fedcba9876543210";
const TENANT_SLUG = "test-tenant";

const ADMIN_EMAIL = "admin@example.test";
const ADMIN_PASSWORD = "Tenant-Admin-Password-1!";
const MEMBER_EMAIL = "member@example.test";
const MEMBER_PASSWORD = "Tenant-Member-Password-1!";

describe("tenant-template app", () => {
  let ws;
  let db;
  let server;
  let baseUrl;

  before(async () => {
    ws = createTestWorkspace("tenant");
    const dbPath = join(ws.dir, "tenant.db");
    const dbUrl = `file:${dbPath}`;

    await pushSchema("tenant", dbUrl, ws.env);

    db = openDb(dbUrl);
    const now = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO users (id, email, password_hash, role, is_verified, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        "00000000-0000-4000-8000-000000000101",
        ADMIN_EMAIL,
        hashPassword(ADMIN_PASSWORD),
        "admin",
        1,
        now,
        now,
      ],
    });
    await db.execute({
      sql: `INSERT INTO users (id, email, password_hash, role, is_verified, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        "00000000-0000-4000-8000-000000000102",
        MEMBER_EMAIL,
        hashPassword(MEMBER_PASSWORD),
        "member",
        1,
        now,
        now,
      ],
    });
    await db.execute({
      sql: `INSERT INTO config (key, value, updated_at) VALUES (?, ?, ?)`,
      args: [
        "branding",
        JSON.stringify({
          primaryColor: "#3b82f6",
          logo: null,
          fontFamily: "Inter",
          borderRadius: "md",
          darkMode: "auto",
        }),
        now,
      ],
    });
    await db.execute({
      sql: `INSERT INTO audit_log (id, user_id, action, target, ip_address, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "00000000-0000-4000-8000-000000000201",
        "00000000-0000-4000-8000-000000000101",
        "tenant.seeded",
        "workspace",
        "127.0.0.1",
        now,
      ],
    });

    server = await startNextApp({
      app: "tenant-template",
      readyPath: "/login",
      env: {
        ...ws.env,
        TURSO_URL: dbUrl,
        JWT_SECRET,
        TENANT_SLUG,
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

  test("public login page and health endpoint respond 200 with real content and compiled CSS", async () => {
    const root = await fetch(`${baseUrl}/`, { redirect: "manual" });
    assertRedirectTo(root, "/dashboard", "tenant /");

    const login = await fetch(`${baseUrl}/login`, { redirect: "manual" });
    assert.equal(login.status, 200);
    const loginHtml = await login.text();
    assert.match(loginHtml, /<html[^>]*lang="en"/);
    assert.ok(loginHtml.includes("Sign in"));
    await assertStylesheetLoads(baseUrl, loginHtml);

    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    const healthJson = await health.json();
    assert.equal(healthJson.status, "ok");
    assert.equal(healthJson.db, "ok");
    assert.equal(healthJson.slug, TENANT_SLUG);
  });

  test("en and fr message catalogs share the same non-empty key structure", () => {
    // Note: HTTP locale switching for fr is not wired up in apps/tenant-template
    // (i18n/request.ts defaults requestLocale to "en" with no locale routing).
    assertCatalogsMatch("tenant-template");
  });

  test("login rejects missing or invalid credentials and accepts valid password with intended cookie flags", async () => {
    const missing = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: ADMIN_EMAIL }),
    });
    assert.equal(missing.status, 400);

    const wrongPwd = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: "wrong-password" }),
    });
    assert.equal(wrongPwd.status, 401);
    assert.equal(parseSetCookies(wrongPwd).size, 0);

    const unknownUser = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.test", password: ADMIN_PASSWORD }),
    });
    assert.equal(unknownUser.status, 401);
    assert.equal(parseSetCookies(unknownUser).size, 0);

    const ok = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.user.email, ADMIN_EMAIL);
    assert.equal(body.user.role, "admin");
    assert.ok(body.accessToken);

    const cookies = parseSetCookies(ok);
    const access = cookies.get("shipyard_access");
    const refresh = cookies.get("shipyard_refresh");
    assert.ok(access, "expected shipyard_access cookie");
    assert.ok(refresh, "expected shipyard_refresh cookie");

    for (const [cookie, expectedMaxAge] of [
      [access, 15 * 60],
      [refresh, 30 * 24 * 60 * 60],
    ]) {
      assert.equal(cookie.attrs.get("httponly"), true, `${cookie.name} must be HttpOnly`);
      assert.equal(cookie.attrs.get("secure"), true, `${cookie.name} must be Secure`);
      assert.equal(
        String(cookie.attrs.get("samesite")).toLowerCase(),
        "lax",
        `${cookie.name} must be SameSite=Lax`
      );
      assert.equal(cookie.attrs.get("path"), "/", `${cookie.name} must have Path=/`);
      assert.equal(
        cookie.attrs.get("max-age"),
        String(expectedMaxAge),
        `${cookie.name} max-age`
      );
    }

    const tokenRows = await db.execute({
      sql: "SELECT user_id, revoked_at FROM refresh_tokens WHERE user_id = ?",
      args: ["00000000-0000-4000-8000-000000000101"],
    });
    assert.equal(tokenRows.rows.length, 1);
    assert.equal(tokenRows.rows[0].revoked_at, null);

    // Refresh rotation accepts the issued token once and revokes it.
    const rotated = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { cookie: `shipyard_refresh=${refresh.value}` },
    });
    assert.equal(rotated.status, 200);
    const rotatedCookies = parseSetCookies(rotated);
    assert.ok(rotatedCookies.get("shipyard_access"));
    assert.ok(rotatedCookies.get("shipyard_refresh"));
    assert.notEqual(rotatedCookies.get("shipyard_refresh").value, refresh.value);

    const replay = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { cookie: `shipyard_refresh=${refresh.value}` },
    });
    assert.equal(replay.status, 401);

    // Issued access cookie unlocks dashboard and admin pages.
    const freshAccess = rotatedCookies.get("shipyard_access").value;
    const freshRefresh = rotatedCookies.get("shipyard_refresh").value;
    const adminCookie = { cookie: `shipyard_access=${freshAccess}` };
    for (const [path, expected] of [
      ["/dashboard", ADMIN_EMAIL],
      ["/dashboard/users", MEMBER_EMAIL],
      ["/dashboard/audit", "tenant.seeded"],
    ]) {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: adminCookie,
        redirect: "manual",
      });
      assert.equal(res.status, 200, `${path} should allow admin`);
      assert.ok((await res.text()).includes(expected), `${path} missing ${expected}`);
    }

    const getLogout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "GET",
      headers: { cookie: `shipyard_access=${freshAccess}; shipyard_refresh=${freshRefresh}` },
      redirect: "manual",
    });
    assert.equal(getLogout.status, 405, "GET /api/auth/logout must be rejected");

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: `shipyard_access=${freshAccess}; shipyard_refresh=${freshRefresh}` },
    });
    assert.equal(logout.status, 200);
    const cleared = parseSetCookies(logout);
    assert.equal(cleared.get("shipyard_access")?.value, "");
    assert.equal(cleared.get("shipyard_refresh")?.value, "");

    const afterLogoutRefresh = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { cookie: `shipyard_refresh=${freshRefresh}` },
    });
    assert.equal(afterLogoutRefresh.status, 401, "refresh token must be revoked on logout");

    // A database failure is reported, and still ends the session in the browser.
    await db.execute("ALTER TABLE refresh_tokens RENAME TO refresh_tokens_away");
    try {
      const failed = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { cookie: `shipyard_access=${freshAccess}; shipyard_refresh=${freshRefresh}` },
      });
      assert.equal(failed.status, 500);
      assert.equal(parseSetCookies(failed).get("shipyard_access")?.value, "");
      assert.equal(parseSetCookies(failed).get("shipyard_refresh")?.value, "");
    } finally {
      await db.execute("ALTER TABLE refresh_tokens_away RENAME TO refresh_tokens");
    }
  });

  test("dashboard pages refuse missing, forged, expired, and under-privileged sessions", async () => {
    const wrongSecret = signJwt(
      { sub: "u1", role: "admin", email: ADMIN_EMAIL, tenantSlug: TENANT_SLUG },
      OTHER_SECRET
    );
    const expired = signJwt(
      { sub: "u1", role: "admin", email: ADMIN_EMAIL, tenantSlug: TENANT_SLUG },
      JWT_SECRET,
      { expiresInSeconds: -60 }
    );
    const memberToken = signJwt(
      { sub: "00000000-0000-4000-8000-000000000102", role: "member", email: MEMBER_EMAIL, tenantSlug: TENANT_SLUG },
      JWT_SECRET
    );

    const authCases = [
      ["no session", {}],
      ["wrong secret", { cookie: `shipyard_access=${wrongSecret}` }],
      ["expired token", { cookie: `shipyard_access=${expired}` }],
    ];

    for (const path of ["/dashboard", "/dashboard/users", "/dashboard/audit", "/dashboard/settings"]) {
      for (const [label, headers] of authCases) {
        const res = await fetch(`${baseUrl}${path}`, {
          headers,
          redirect: "manual",
        });
        assertRedirectTo(res, "/login", `${path} (${label})`);
      }
    }

    const memberHeaders = { cookie: `shipyard_access=${memberToken}` };
    const memberDashboard = await fetch(`${baseUrl}/dashboard`, {
      headers: memberHeaders,
      redirect: "manual",
    });
    assert.equal(memberDashboard.status, 200);
    assert.ok((await memberDashboard.text()).includes(MEMBER_EMAIL));

    for (const adminPath of ["/dashboard/users", "/dashboard/audit", "/dashboard/settings"]) {
      const res = await fetch(`${baseUrl}${adminPath}`, {
        headers: memberHeaders,
        redirect: "manual",
      });
      assertRedirectTo(res, "/dashboard", `${adminPath} (member role)`);
    }
  });

  test("users and config API routes enforce admin session, schema roles, and allowed config keys", async () => {
    const memberToken = signJwt(
      { sub: "00000000-0000-4000-8000-000000000102", role: "member", email: MEMBER_EMAIL, tenantSlug: TENANT_SLUG },
      JWT_SECRET
    );
    const viewerToken = signJwt(
      { sub: "00000000-0000-4000-8000-000000000103", role: "viewer", email: "viewer@example.test", tenantSlug: TENANT_SLUG },
      JWT_SECRET
    );
    const adminToken = signJwt(
      { sub: "00000000-0000-4000-8000-000000000101", role: "admin", email: ADMIN_EMAIL, tenantSlug: TENANT_SLUG },
      JWT_SECRET
    );

    const adminHeaders = {
      cookie: `shipyard_access=${adminToken}`,
      "content-type": "application/json",
    };
    const memberHeaders = {
      cookie: `shipyard_access=${memberToken}`,
      "content-type": "application/json",
    };
    const viewerHeaders = {
      cookie: `shipyard_access=${viewerToken}`,
      "content-type": "application/json",
    };

    // Missing session -> 401
    assert.equal((await fetch(`${baseUrl}/api/users`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/users`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "x@example.test", role: "viewer" }),
      })).status,
      401
    );
    assert.equal((await fetch(`${baseUrl}/api/config`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/config`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: "branding", value: "{}" }),
      })).status,
      401
    );

    // Non-admin role -> 403
    assert.equal((await fetch(`${baseUrl}/api/users`, { headers: memberHeaders })).status, 403);
    assert.equal(
      (await fetch(`${baseUrl}/api/users`, {
        method: "POST",
        headers: viewerHeaders,
        body: JSON.stringify({ email: "x@example.test", role: "viewer" }),
      })).status,
      403
    );
    assert.equal((await fetch(`${baseUrl}/api/config`, { headers: memberHeaders })).status, 403);
    assert.equal(
      (await fetch(`${baseUrl}/api/config`, {
        method: "PATCH",
        headers: memberHeaders,
        body: JSON.stringify({ key: "branding", value: "{}" }),
      })).status,
      403
    );

    // Admin allowed, invalid role / key rejected with 400
    const usersList = await fetch(`${baseUrl}/api/users`, { headers: adminHeaders });
    assert.equal(usersList.status, 200);
    assert.ok((await usersList.json()).total >= 2);

    const badRole = await fetch(`${baseUrl}/api/users`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ email: "escalate@example.test", role: "super_admin" }),
    });
    assert.equal(badRole.status, 400);

    const created = await fetch(`${baseUrl}/api/users`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ email: "invited@example.test", role: "viewer" }),
    });
    assert.equal(created.status, 201);
    await db.execute({ sql: "DELETE FROM users WHERE email = ?", args: ["invited@example.test"] });

    const cfgGet = await fetch(`${baseUrl}/api/config?key=branding`, { headers: adminHeaders });
    assert.equal(cfgGet.status, 200);

    const badKey = await fetch(`${baseUrl}/api/config`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ key: "plan_limits", value: JSON.stringify({ maxUsers: 999999 }) }),
    });
    assert.equal(badKey.status, 400);

    const okPatch = await fetch(`${baseUrl}/api/config`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({
        key: "branding",
        value: JSON.stringify({ primaryColor: "#3b82f6", logo: null, fontFamily: "Inter", borderRadius: "md", darkMode: "auto" }),
      }),
    });
    assert.equal(okPatch.status, 200);
  });
});
