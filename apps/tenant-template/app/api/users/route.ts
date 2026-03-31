import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@lib/db";
import { users } from "@shipyard/db/tenant";
import { hashPassword } from "@shipyard/auth";
import { desc } from "drizzle-orm";

export async function GET() {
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
}

export async function POST(req: NextRequest) {
  const { email, role, password } = await req.json();
  if (!email || !role) {
    return NextResponse.json({ error: "email and role required" }, { status: 400 });
  }

  const db = getDb();
  const tempPassword = password || crypto.randomUUID().slice(0, 12);
  const hash = await hashPassword(tempPassword);

  await db.insert(users).values({
    id: crypto.randomUUID(),
    email,
    passwordHash: hash,
    role,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  return NextResponse.json({ message: "User created", tempPassword }, { status: 201 });
}
