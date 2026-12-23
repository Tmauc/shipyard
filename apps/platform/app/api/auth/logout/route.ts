import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies } from "@shipyard/auth";

export async function POST(req: NextRequest) {
  await clearAuthCookies();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.url;
  return NextResponse.redirect(new URL("/login", baseUrl), 303);
}
