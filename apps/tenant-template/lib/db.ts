import { getTenantDb, type TenantDb } from "@shipyard/db/client";

let db: TenantDb | null = null;

export function getDb(): TenantDb {
  if (!db) {
    db = getTenantDb();
  }
  return db;
}
