import { type NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, type TokenPayload } from "./jwt.js";

type Role = "admin" | "member" | "viewer" | "super_admin";

interface AuthOptions {
  roles?: Role[];
  secret: string;
}

export function withAuth(
  handler: (
    req: NextRequest,
    context: { params: Promise<Record<string, string>>; user: TokenPayload }
  ) => Promise<Response>,
  options: AuthOptions
) {
  return async (
    req: NextRequest,
    context: { params: Promise<Record<string, string>> }
  ): Promise<Response> => {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    // Also check cookie
    const cookieToken = req.cookies.get("shipyard_access")?.value;
    const accessToken = token || cookieToken;

    if (!accessToken) {
      return NextResponse.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const payload = await verifyAccessToken(accessToken, options.secret);
    if (!payload) {
      return NextResponse.json(
        { error: "Invalid or expired token", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    if (options.roles && !options.roles.includes(payload.role as Role)) {
      return NextResponse.json(
        { error: "Insufficient permissions", code: "FORBIDDEN" },
        { status: 403 }
      );
    }

    return handler(req, { ...context, user: payload });
  };
}
