import { NextResponse, type NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { getSession as getBaseSession, withAuth, type TokenPayload } from "@shipyard/auth";

export async function requireAuth(): Promise<TokenPayload> {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");

  const session = await getBaseSession(secret);
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdmin(): Promise<TokenPayload> {
  const session = await requireAuth();
  if (session.role !== "admin") {
    redirect("/dashboard");
  }
  return session;
}

export async function getOptionalSession(): Promise<TokenPayload | null> {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  return getBaseSession(secret);
}

/** For route handlers: JSON 401 without a session, 403 for another role. */
export function withAdmin(handler: (req: NextRequest) => Promise<Response>) {
  return async (req: NextRequest): Promise<Response> => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
    return withAuth((authedReq) => handler(authedReq), {
      roles: ["admin"],
      secret,
    })(req, { params: Promise.resolve({}) });
  };
}
