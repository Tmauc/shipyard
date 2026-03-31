import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// ─── Users ───────────────────────────────────────────────────────────
export const users = sqliteTable("users", {
  id: text("id").primaryKey(), // UUID
  email: text("email").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("member"), // "admin" | "member" | "viewer"
  isVerified: integer("is_verified", { mode: "boolean" }).default(false),
  lastLogin: text("last_login"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ─── Config (key-value) ──────────────────────────────────────────────
export const config = sqliteTable("config", {
  key: text("key").primaryKey(),
  value: text("value").notNull(), // JSON
  updatedAt: text("updated_at").notNull(),
});

// ─── Refresh Tokens ──────────────────────────────────────────────────
export const refreshTokens = sqliteTable("refresh_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
  revokedAt: text("revoked_at"),
});

// ─── Audit Log ───────────────────────────────────────────────────────
export const auditLog = sqliteTable("audit_log", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  action: text("action").notNull(),
  target: text("target"),
  metadata: text("metadata"), // JSON
  ipAddress: text("ip_address"),
  createdAt: text("created_at").notNull(),
});

// ─── Type exports ────────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Config = typeof config.$inferSelect;
export type AuditLogEntry = typeof auditLog.$inferSelect;
export type RefreshToken = typeof refreshTokens.$inferSelect;
