import { drizzle } from "drizzle-orm/libsql";
import { createClient, type Client } from "@libsql/client";
import * as platformSchema from "./platform/schema.js";
import * as tenantSchema from "./tenant/schema.js";

// ─── Platform DB (singleton) ─────────────────────────────────────────
let platformClient: Client | null = null;

export function getPlatformDb() {
  if (!platformClient) {
    platformClient = createClient({
      url: process.env.TURSO_PLATFORM_URL || "file:local-platform.db",
      authToken: process.env.TURSO_PLATFORM_TOKEN,
    });
  }
  return drizzle(platformClient, { schema: platformSchema });
}

// ─── Tenant DB (dynamic per-tenant) ─────────────────────────────────
export function getTenantDb(url?: string, token?: string) {
  const client = createClient({
    url: url || process.env.TURSO_URL || "file:local-tenant.db",
    authToken: token || process.env.TURSO_TOKEN,
  });
  return drizzle(client, { schema: tenantSchema });
}

// ─── Re-export schemas ──────────────────────────────────────────────
export { platformSchema, tenantSchema };
export type PlatformDb = ReturnType<typeof getPlatformDb>;
export type TenantDb = ReturnType<typeof getTenantDb>;
