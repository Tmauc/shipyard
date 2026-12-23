import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@lib/db";
import { users } from "@shipyard/db/tenant";
import { withAdmin } from "@lib/session";
import { hashPassword } from "@shipyard/auth";
import { desc } from "drizzle-orm";

const ALLOWED_ROLES = new Set(["admin", "member", "viewer"]);

export const GET = withAdmin(async () => {
  const db = getDb();
  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      isVerified: users.isVerified,
      lastLogin: users.lastLogin,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  return NextResponse.json({ users: allUsers, total: allUsers.length });
});

export const POST = withAdmin(async (req: NextRequest) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { email, role, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== "string" || !email.trim() || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }
  if (typeof role !== "string" || !ALLOWED_ROLES.has(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }
  if (password !== undefined && (typeof password !== "string" || password.length === 0)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 400 });
  }

  const db = getDb();
  const tempPassword = password || crypto.randomUUID().slice(0, 12);
  const hash = await hashPassword(tempPassword);

  await db.insert(users).values({
    id: crypto.randomUUID(),
    email: email.trim(),
    passwordHash: hash,
    role,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  return NextResponse.json({ message: "User created", tempPassword }, { status: 201 });
});
