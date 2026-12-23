import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { clearAuthCookies, getRefreshToken, hashToken } from "@shipyard/auth";
import { refreshTokens } from "@shipyard/db/tenant";
import { getDb } from "@lib/db";

export async function POST() {
  const rawRefresh = await getRefreshToken();
  await clearAuthCookies();

  if (rawRefresh) {
    try {
      await getDb()
        .update(refreshTokens)
        .set({ revokedAt: new Date().toISOString() })
        .where(
          and(
            eq(refreshTokens.tokenHash, await hashToken(rawRefresh)),
            isNull(refreshTokens.revokedAt)
          )
        );
    } catch (err) {
      // An answer, not a throw: a thrown error would lose the cleared cookies.
      console.error("[logout] Failed to revoke the refresh token:", err);
      return NextResponse.json({ error: "Token not revoked" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
