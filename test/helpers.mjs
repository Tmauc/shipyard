import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
export const ROOT_DIR = resolve(here, "..");

const activeCleanups = new Set();

function registerCleanup(fn) {
  activeCleanups.add(fn);
  return () => activeCleanups.delete(fn);
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    for (const fn of activeCleanups) {
      try {
        fn();
      } catch {
        // Best-effort shutdown on signal.
      }
    }
    process.exit(1);
  });
}

process.on("exit", () => {
  for (const fn of activeCleanups) {
    try {
      fn();
    } catch {
      // Best-effort shutdown on exit.
    }
  }
});

export function createTestWorkspace(prefix) {
  const dir = mkdtempSync(join(tmpdir(), `shipyard-test-${prefix}-`));
  const homeDir = join(dir, "home");
  const xdgConfig = join(dir, "xdg-config");
  const xdgData = join(dir, "xdg-data");
  const xdgState = join(dir, "xdg-state");
  for (const p of [homeDir, xdgConfig, xdgData, xdgState]) {
    mkdirSync(p, { recursive: true });
  }
  return {
    dir,
    env: {
      HOME: homeDir,
      XDG_CONFIG_HOME: xdgConfig,
      XDG_DATA_HOME: xdgData,
      XDG_STATE_HOME: xdgState,
    },
    cleanup() {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Could not acquire free port")));
        return;
      }
      server.close((err) => (err ? reject(err) : resolvePort(address.port)));
    });
  });
}

export async function pushSchema(kind, dbUrl, extraEnv = {}) {
  const config =
    kind === "platform" ? "drizzle.platform.config.ts" : "drizzle.tenant.config.ts";
  const dbDir = join(ROOT_DIR, "packages", "db");
  const drizzleKitBin = join(dbDir, "node_modules", "drizzle-kit", "bin.cjs");

  await new Promise((resolveRun, reject) => {
    const child = spawn(
      process.execPath,
      [drizzleKitBin, "push", `--config=${config}`, "--force"],
      {
        cwd: dbDir,
        env: {
          PATH: process.env.PATH,
          NODE_ENV: "development",
          ...extraEnv,
          ...(kind === "platform"
            ? { TURSO_PLATFORM_URL: dbUrl }
            : { TURSO_URL: dbUrl }),
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolveRun();
      else reject(new Error(`drizzle-kit push (${kind}) failed (${code}):\n${output}`));
    });
  });
}

export function openDb(dbUrl) {
  const req = createRequire(join(ROOT_DIR, "packages", "db", "package.json"));
  const { createClient } = req("@libsql/client");
  return createClient({ url: dbUrl });
}

export function hashPassword(password) {
  // Matches packages/auth/src/password.ts (PBKDF2-SHA256, 100k iterations, 16-byte salt, 32-byte key).
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function signJwt(payload, secret, { expiresInSeconds = 900 } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64Url(
    JSON.stringify({
      ...payload,
      iss: "shipyard",
      aud: "shipyard-app",
      iat: now,
      exp: now + expiresInSeconds,
    })
  );
  const signature = createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64url");
  return `${header}.${body}.${signature}`;
}

function base64Url(value) {
  return Buffer.from(value, "utf8").toString("base64url");
}

export function signStripeWebhook(payload, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`, "utf8")
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

export function parseSetCookies(res) {
  const map = new Map();
  const rawList = typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : [];
  for (const raw of rawList) {
    const parts = raw.split(";").map((p) => p.trim());
    const [pair, ...attrParts] = parts;
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx);
    const value = pair.slice(eqIdx + 1);
    const attrs = new Map();
    for (const part of attrParts) {
      const idx = part.indexOf("=");
      if (idx === -1) attrs.set(part.toLowerCase(), true);
      else attrs.set(part.slice(0, idx).toLowerCase(), part.slice(idx + 1));
    }
    map.set(name, { name, value, raw, attrs });
  }
  return map;
}

export async function startNextApp({ app, env, readyPath = "/login" }) {
  const port = await getFreePort();
  const appDir = join(ROOT_DIR, "apps", app);
  const nextBin = join(appDir, "node_modules", "next", "dist", "bin", "next");

  const proc = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: appDir,
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        // Ensure no inherited external credentials can ever be used.
        STRIPE_SECRET_KEY: "",
        STRIPE_WEBHOOK_SECRET: "",
        TURSO_API_TOKEN: "",
        TURSO_ORG: "",
        TURSO_PLATFORM_TOKEN: "",
        TURSO_TOKEN: "",
        VERCEL_TOKEN: "",
        VERCEL_TEAM_ID: "",
        VERCEL_TENANT_REPO: "",
        RESEND_API_KEY: "",
        ...env,
        NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${port}`,
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  let logs = "";
  proc.stdout.on("data", (d) => (logs += d));
  proc.stderr.on("data", (d) => (logs += d));

  let stopped = false;
  const killSync = () => {
    if (!stopped && proc.exitCode === null) {
      stopped = true;
      proc.kill("SIGKILL");
    }
  };
  const unregister = registerCleanup(killSync);

  async function stop() {
    if (stopped || proc.exitCode !== null) {
      unregister();
      return;
    }
    stopped = true;
    await new Promise((resolveStop) => {
      const timer = setTimeout(() => {
        if (proc.exitCode === null) proc.kill("SIGKILL");
      }, 5_000);
      timer.unref();
      proc.once("exit", () => {
        clearTimeout(timer);
        resolveStop();
      });
      proc.kill("SIGTERM");
    });
    unregister();
  }

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 20_000;
  let lastError = null;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      unregister();
      throw new Error(`next start (${app}) exited early (${proc.exitCode}):\n${logs}`);
    }
    try {
      const res = await fetch(`${baseUrl}${readyPath}`, { redirect: "manual" });
      if (res.status > 0) {
        return { baseUrl, port, stop, logs: () => logs };
      }
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  await stop();
  throw new Error(`next start (${app}) timed out (${lastError}):\n${logs}`);
}

export function assertRedirectTo(res, expectedPath, label) {
  assert.ok(
    [302, 303, 307, 308].includes(res.status),
    `${label}: expected redirect status, got ${res.status}`
  );
  const location = res.headers.get("location") || "";
  assert.ok(
    location === expectedPath || location.endsWith(expectedPath),
    `${label}: expected redirect to ${expectedPath}, got ${location}`
  );
}

export function flattenMessageKeys(obj, prefix = "") {
  const keys = [];
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      keys.push(`${full}#${value.length}`);
      value.forEach((item, index) => {
        if (item && typeof item === "object") {
          keys.push(...flattenMessageKeys(item, `${full}[${index}]`));
        } else {
          assert.ok(
            typeof item === "string" && item.trim().length > 0,
            `empty translation at ${full}[${index}]`
          );
        }
      });
    } else if (value && typeof value === "object") {
      keys.push(...flattenMessageKeys(value, full));
    } else {
      assert.ok(
        typeof value === "string" && value.trim().length > 0,
        `empty translation at ${full}`
      );
      keys.push(full);
    }
  }
  return keys.sort();
}

export function assertCatalogsMatch(app) {
  const en = JSON.parse(
    readFileSync(join(ROOT_DIR, "apps", app, "messages", "en.json"), "utf8")
  );
  const fr = JSON.parse(
    readFileSync(join(ROOT_DIR, "apps", app, "messages", "fr.json"), "utf8")
  );
  assert.deepEqual(
    flattenMessageKeys(fr),
    flattenMessageKeys(en),
    `${app}: fr.json keys must match en.json keys`
  );
}

export async function assertStylesheetLoads(baseUrl, html) {
  const match = html.match(/href="(\/_next\/static\/[^"]+\.css[^"]*)"/);
  assert.ok(match, "expected at least one built CSS stylesheet link in HTML");
  const cssRes = await fetch(`${baseUrl}${match[1]}`);
  assert.equal(cssRes.status, 200, `CSS asset ${match[1]} failed`);
  const css = await cssRes.text();
  assert.ok(css.length > 100, `CSS asset ${match[1]} unexpectedly empty`);
}
