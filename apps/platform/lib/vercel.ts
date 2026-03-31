const VERCEL_API = "https://api.vercel.com";

function getHeaders() {
  const token = process.env.VERCEL_TOKEN;
  if (!token) throw new Error("VERCEL_TOKEN is required");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function teamQuery(): string {
  const teamId = process.env.VERCEL_TEAM_ID;
  return teamId ? `?teamId=${teamId}` : "";
}

interface VercelProject {
  id: string;
  name: string;
}

export async function createVercelProject(opts: {
  name: string;
  repo: string;
}): Promise<VercelProject> {
  const [owner, repoName] = opts.repo.split("/");

  const res = await fetch(`${VERCEL_API}/v9/projects${teamQuery()}`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      name: opts.name,
      framework: "nextjs",
      gitRepository: {
        type: "github",
        repo: `${owner}/${repoName}`,
      },
      buildCommand: "exit 0", // Placeholder — replaced after env vars set
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to create Vercel project: ${await res.text()}`);
  }

  const project = await res.json();
  return { id: project.id, name: project.name };
}

export async function setVercelEnvVars(
  projectId: string,
  envVars: Record<string, string>
): Promise<void> {
  const entries = Object.entries(envVars).map(([key, value]) => ({
    key,
    value,
    type: key.includes("SECRET") || key.includes("TOKEN") ? "encrypted" : "plain",
    target: ["production", "preview", "development"],
  }));

  const res = await fetch(
    `${VERCEL_API}/v10/projects/${projectId}/env${teamQuery()}`,
    {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(entries),
    }
  );

  if (!res.ok) {
    throw new Error(`Failed to set env vars: ${await res.text()}`);
  }
}

export async function triggerDeployment(
  projectId: string,
  projectName: string
): Promise<void> {
  // Update build command to real one
  await fetch(`${VERCEL_API}/v9/projects/${projectId}${teamQuery()}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({ buildCommand: "pnpm build" }),
  });

  // Create deploy hook
  const hookRes = await fetch(
    `${VERCEL_API}/v1/projects/${projectId}/deploy-hooks${teamQuery()}`,
    {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ name: "initial-deploy", ref: "main" }),
    }
  );

  if (!hookRes.ok) {
    throw new Error(`Failed to create deploy hook: ${await hookRes.text()}`);
  }

  const { url: hookUrl } = await hookRes.json();

  // Trigger deployment via hook
  const deployRes = await fetch(hookUrl, { method: "POST" });
  if (!deployRes.ok) {
    throw new Error(`Failed to trigger deployment: ${await deployRes.text()}`);
  }
}
