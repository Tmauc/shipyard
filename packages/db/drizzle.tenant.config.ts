import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/tenant/schema.ts",
  dialect: "turso",
  dbCredentials: {
    url: process.env.TURSO_URL || "file:local-tenant.db",
    authToken: process.env.TURSO_TOKEN,
  },
});
