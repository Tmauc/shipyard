import { eq } from "drizzle-orm";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants, provisioningLogs } from "@shipyard/db/platform";
import { hashPassword, generateTempPassword, generateSecret } from "@shipyard/auth";
import { sendEmail, welcomeEmail } from "@shipyard/email";
import { createTenantDatabase } from "./turso";
import { createVercelProject, setVercelEnvVars, triggerDeployment } from "./vercel";
import { getTenantDb } from "@shipyard/db/client";
import * as tenantSchema from "@shipyard/db/tenant";

interface ProvisionInput {
  slug: string;
  name: string;
  email: string;
  plan: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
}

type Step =
  | "db_create"
  | "schema_push"
  | "seed_config"
  | "create_admin"
  | "vercel_project"
  | "welcome_email"
  | "finalize";

interface StepStatus {
  step: Step;
  status: "pending" | "success" | "error";
  error?: string;
}

export async function provisionTenant(input: ProvisionInput): Promise<void> {
  const db = getPlatformDb();
  const tenantId = crypto.randomUUID();
  const now = new Date().toISOString();

  const steps: StepStatus[] = [
    { step: "db_create", status: "pending" },
    { step: "schema_push", status: "pending" },
    { step: "seed_config", status: "pending" },
    { step: "create_admin", status: "pending" },
    { step: "vercel_project", status: "pending" },
    { step: "welcome_email", status: "pending" },
    { step: "finalize", status: "pending" },
  ];

  function updateStep(step: Step, status: "success" | "error", error?: string) {
    const s = steps.find((s) => s.step === step);
    if (s) {
      s.status = status;
      if (error) s.error = error;
    }
  }

  async function logStep(step: Step, status: "success" | "error", error?: string) {
    updateStep(step, status, error);
    await db.insert(provisioningLogs).values({
      id: crypto.randomUUID(),
      tenantId,
      step,
      status,
      error: error || null,
      createdAt: new Date().toISOString(),
    });
    // Update tenant record with step progress
    await db
      .update(tenants)
      .set({
        provisioningSteps: JSON.stringify(steps),
        provisioningError: error || null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(tenants.id, tenantId));
  }

  // Insert initial tenant record
  await db.insert(tenants).values({
    id: tenantId,
    slug: input.slug,
    name: input.name,
    email: input.email,
    plan: input.plan,
    status: "provisioning",
    tursoDbName: `db-${input.slug}`,
    tursoDbUrl: "",
    stripeCustomerId: input.stripeCustomerId,
    stripeSubscriptionId: input.stripeSubscriptionId,
    provisioningSteps: JSON.stringify(steps),
    createdAt: now,
    updatedAt: now,
  });

  let tursoUrl = "";
  let tursoToken = "";
  let tempPassword = "";
  const jwtSecret = generateSecret();

  try {
    // Step 1: Create Turso database
    const tursoDb = await createTenantDatabase(input.slug);
    tursoUrl = tursoDb.url;
    tursoToken = tursoDb.token;
    await db
      .update(tenants)
      .set({ tursoDbUrl: tursoUrl, updatedAt: new Date().toISOString() })
      .where(eq(tenants.id, tenantId));
    await logStep("db_create", "success");
  } catch (err) {
    await logStep("db_create", "error", String(err));
    await db.update(tenants).set({ status: "failed" }).where(eq(tenants.id, tenantId));
    throw err;
  }

  try {
    // Step 2: Push tenant schema
    // In production, use drizzle-kit push programmatically or via exec
    // For now, we create tables directly
    const tenantDb = getTenantDb(tursoUrl, tursoToken);
    await tenantDb.run(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member', is_verified INTEGER DEFAULT 0,
      last_login TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`);
    await tenantDb.run(`CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL
    )`);
    await tenantDb.run(`CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL, revoked_at TEXT
    )`);
    await tenantDb.run(`CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY, user_id TEXT, action TEXT NOT NULL, target TEXT,
      metadata TEXT, ip_address TEXT, created_at TEXT NOT NULL
    )`);
    await logStep("schema_push", "success");
  } catch (err) {
    await logStep("schema_push", "error", String(err));
    throw err;
  }

  try {
    // Step 3: Seed config
    const tenantDb = getTenantDb(tursoUrl, tursoToken);
    const seedNow = new Date().toISOString();
    await tenantDb.insert(tenantSchema.config).values([
      {
        key: "branding",
        value: JSON.stringify({
          primaryColor: "#3b82f6",
          logo: null,
          fontFamily: "Inter",
          borderRadius: "md",
          darkMode: "auto",
        }),
        updatedAt: seedNow,
      },
      {
        key: "plan_limits",
        value: JSON.stringify({
          maxUsers: input.plan === "starter" ? 5 : input.plan === "pro" ? 25 : 999,
          features: input.plan === "enterprise"
            ? ["analytics", "custom_domain", "api_access", "sso"]
            : input.plan === "pro"
            ? ["analytics", "custom_domain", "api_access"]
            : ["analytics"],
        }),
        updatedAt: seedNow,
      },
      {
        key: "i18n",
        value: JSON.stringify({ defaultLocale: "en", availableLocales: ["en", "fr"] }),
        updatedAt: seedNow,
      },
    ]);
    await logStep("seed_config", "success");
  } catch (err) {
    await logStep("seed_config", "error", String(err));
    throw err;
  }

  try {
    // Step 4: Create admin user
    tempPassword = generateTempPassword();
    const hash = await hashPassword(tempPassword);
    const tenantDb = getTenantDb(tursoUrl, tursoToken);
    await tenantDb.insert(tenantSchema.users).values({
      id: crypto.randomUUID(),
      email: input.email,
      passwordHash: hash,
      role: "admin",
      isVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await logStep("create_admin", "success");
  } catch (err) {
    await logStep("create_admin", "error", String(err));
    throw err;
  }

  try {
    // Step 5: Create Vercel project + deploy
    const repo = process.env.VERCEL_TENANT_REPO;
    if (!repo) throw new Error("VERCEL_TENANT_REPO is required");

    const project = await createVercelProject({
      name: `tenant-${input.slug}`,
      repo,
    });

    await setVercelEnvVars(project.id, {
      TURSO_URL: tursoUrl,
      TURSO_TOKEN: tursoToken,
      JWT_SECRET: jwtSecret,
      TENANT_SLUG: input.slug,
      NEXT_PUBLIC_APP_URL: `https://tenant-${input.slug}.vercel.app`,
    });

    await triggerDeployment(project.id, project.name);

    const siteUrl = `https://tenant-${input.slug}.vercel.app`;
    await db
      .update(tenants)
      .set({
        vercelProjectId: project.id,
        siteUrl,
        status: "deploying",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(tenants.id, tenantId));
    await logStep("vercel_project", "success");
  } catch (err) {
    await logStep("vercel_project", "error", String(err));
    throw err;
  }

  try {
    // Step 6: Send welcome email
    const siteUrl = `https://tenant-${input.slug}.vercel.app`;
    await sendEmail({
      to: input.email,
      subject: "Your workspace is ready — Shipyard",
      html: welcomeEmail({
        name: input.name,
        loginUrl: `${siteUrl}/login`,
        tempPassword,
        plan: input.plan,
      }),
    });
    await logStep("welcome_email", "success");
  } catch (err) {
    // Non-fatal — don't throw
    await logStep("welcome_email", "error", String(err));
    console.error("[provisioning] Welcome email failed:", err);
  }

  // Step 7: Finalize
  await logStep("finalize", "success");
}
