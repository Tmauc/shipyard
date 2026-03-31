const TURSO_API_BASE = "https://api.turso.tech/v1";

function getHeaders() {
  const token = process.env.TURSO_API_TOKEN;
  if (!token) throw new Error("TURSO_API_TOKEN is required");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function getOrg(): string {
  const org = process.env.TURSO_ORG;
  if (!org) throw new Error("TURSO_ORG is required");
  return org;
}

interface TenantDatabase {
  url: string;
  token: string;
  name: string;
}

export async function createTenantDatabase(
  slug: string
): Promise<TenantDatabase> {
  const org = getOrg();
  const dbName = `db-${slug}`;

  // Create database
  const createRes = await fetch(
    `${TURSO_API_BASE}/organizations/${org}/databases`,
    {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ name: dbName, group: "default" }),
    }
  );

  if (!createRes.ok) {
    const body = await createRes.text();
    // Gracefully handle "already exists"
    if (body.includes("already exists")) {
      console.log(`[turso] Database ${dbName} already exists, reusing`);
    } else {
      throw new Error(`Failed to create database: ${body}`);
    }
  }

  // Get database info
  const infoRes = await fetch(
    `${TURSO_API_BASE}/organizations/${org}/databases/${dbName}`,
    { headers: getHeaders() }
  );
  if (!infoRes.ok) throw new Error("Failed to get database info");
  const { database } = await infoRes.json();

  // Create auth token
  const tokenRes = await fetch(
    `${TURSO_API_BASE}/organizations/${org}/databases/${dbName}/auth/tokens`,
    {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ authorization: "full-access", expiration: "never" }),
    }
  );
  if (!tokenRes.ok) throw new Error("Failed to create auth token");
  const { jwt } = await tokenRes.json();

  return {
    url: `libsql://${database.Hostname}`,
    token: jwt,
    name: dbName,
  };
}

export async function deleteTenantDatabase(dbName: string): Promise<void> {
  const org = getOrg();
  const res = await fetch(
    `${TURSO_API_BASE}/organizations/${org}/databases/${dbName}`,
    { method: "DELETE", headers: getHeaders() }
  );
  if (!res.ok) {
    console.error(`[turso] Failed to delete ${dbName}:`, await res.text());
  }
}
