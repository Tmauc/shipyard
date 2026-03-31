import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// ─── Tenants ─────────────────────────────────────────────────────────
export const tenants = sqliteTable("tenants", {
  id: text("id").primaryKey(), // UUID
  slug: text("slug").unique().notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  plan: text("plan").notNull(), // "starter" | "pro" | "enterprise"
  status: text("status").notNull().default("provisioning"),
  // "provisioning" | "deploying" | "active" | "suspended" | "cancelled" | "failed"
  tursoDbName: text("turso_db_name").notNull(),
  tursoDbUrl: text("turso_db_url").notNull(),
  vercelProjectId: text("vercel_project_id"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  provisioningSteps: text("provisioning_steps"), // JSON
  provisioningError: text("provisioning_error"),
  siteUrl: text("site_url"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ─── Provisioning Logs ───────────────────────────────────────────────
export const provisioningLogs = sqliteTable("provisioning_logs", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => tenants.id),
  step: text("step").notNull(),
  status: text("status").notNull(), // "pending" | "success" | "error"
  error: text("error"),
  createdAt: text("created_at").notNull(),
});

// ─── Platform Users (super-admins) ──────────────────────────────────
export const platformUsers = sqliteTable("platform_users", {
  id: text("id").primaryKey(),
  email: text("email").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("super_admin"),
  createdAt: text("created_at").notNull(),
});

// ─── Stripe Events (idempotency) ────────────────────────────────────
export const stripeEvents = sqliteTable("stripe_events", {
  id: text("id").primaryKey(), // Stripe event ID
  type: text("type").notNull(),
  processedAt: text("processed_at").notNull(),
});

// ─── Type exports ────────────────────────────────────────────────────
export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
export type ProvisioningLog = typeof provisioningLogs.$inferSelect;
export type PlatformUser = typeof platformUsers.$inferSelect;
