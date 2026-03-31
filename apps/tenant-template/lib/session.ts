import { getSession as getBaseSession, type TokenPayload } from "@shipyard/auth";

export async function requireAuth(): Promise<TokenPayload> {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");

  const session = await getBaseSession(secret);
  if (!session) {
    const { redirect } = await import("next/navigation");
    redirect("/login");
  }
  return session;
}

export async function requireAdmin(): Promise<TokenPayload> {
  const session = await requireAuth();
  if (session.role !== "admin") {
    const { redirect } = await import("next/navigation");
    redirect("/dashboard");
  }
  return session;
}

export async function getOptionalSession(): Promise<TokenPayload | null> {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  return getBaseSession(secret);
}
