import { NextRequest, NextResponse } from "next/server";
import { createCheckoutSession } from "@lib/stripe";
import { rateLimit } from "@lib/rate-limit";
import { getPlatformDb } from "@shipyard/db/client";
import { tenants } from "@shipyard/db/platform";
import { eq } from "drizzle-orm";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/;

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const { success } = rateLimit({ key: `checkout:${ip}`, limit: 5, windowMs: 60_000 });
  if (!success) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  const body = await req.json();
  const { plan, email, name } = body;

  if (!plan || !email || !name) {
    return NextResponse.json(
      { error: "Missing required fields: plan, email, name", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  if (!["starter", "pro", "enterprise"].includes(plan)) {
    return NextResponse.json(
      { error: "Invalid plan", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  // Generate slug from name
  let slug = toSlug(name);
  if (!SLUG_REGEX.test(slug)) {
    slug = `app-${slug}`.slice(0, 50);
  }

  // Check uniqueness
  const db = getPlatformDb();
  const existing = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (existing.length > 0) {
    // Append random suffix
    const suffix = Math.random().toString(36).slice(2, 6);
    slug = `${slug.slice(0, 44)}-${suffix}`;
  }

  try {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const url = await createCheckoutSession({
      plan,
      email,
      slug,
      successUrl: `${appUrl}/checkout/success`,
      cancelUrl: `${appUrl}/#pricing`,
    });

    return NextResponse.json({ url, slug });
  } catch (err) {
    console.error("[checkout] Error:", err);
    return NextResponse.json(
      { error: "Failed to create checkout session", code: "STRIPE_ERROR" },
      { status: 500 }
    );
  }
}
