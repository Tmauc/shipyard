import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "../../packages/db/src/platform/schema.ts",
  dialect: "turso",
  dbCredentials: {
    url: process.env.TURSO_PLATFORM_URL || "file:local-platform.db",
    authToken: process.env.TURSO_PLATFORM_TOKEN,
  },
});
