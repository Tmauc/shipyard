import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@lib/stripe";
import { provisionTenant } from "@lib/provisioning";
import { getPlatformDb } from "@shipyard/db/client";
import { stripeEvents, tenants } from "@shipyard/db/platform";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET not configured");
    return NextResponse.json({ error: "Server config error" }, { status: 500 });
  }

  let event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("[webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const db = getPlatformDb();

  // Atomically claim event before processing so concurrent deliveries run once.
  const claimed = await db
    .insert(stripeEvents)
    .values({
      id: event.id,
      type: event.type,
      processedAt: new Date().toISOString(),
    })
    .onConflictDoNothing()
    .returning({ id: stripeEvents.id });

  if (claimed.length === 0) {
    return NextResponse.json({ received: true, deduplicated: true });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const metadata = session.metadata || {};
        const { tenantSlug, plan, email } = metadata;

        if (!tenantSlug || !plan || !email) {
          console.error("[webhook] Missing metadata on checkout session");
          break;
        }

        await provisionTenant({
          slug: tenantSlug,
          name: tenantSlug, // Can be overridden from session metadata
          email,
          plan,
          stripeCustomerId: session.customer as string,
          stripeSubscriptionId: session.subscription as string,
        });
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object;
        const tenant = await db
          .select()
          .from(tenants)
          .where(eq(tenants.stripeSubscriptionId, sub.id))
          .limit(1);

        if (tenant.length > 0) {
          // Update plan based on price
          await db
            .update(tenants)
            .set({ updatedAt: new Date().toISOString() })
            .where(eq(tenants.id, tenant[0].id));
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object;
        await db
          .update(tenants)
          .set({ status: "cancelled", updatedAt: new Date().toISOString() })
          .where(eq(tenants.stripeSubscriptionId, sub.id));
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object;
        const customerId = invoice.customer as string;
        await db
          .update(tenants)
          .set({ status: "suspended", updatedAt: new Date().toISOString() })
          .where(eq(tenants.stripeCustomerId, customerId));
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object;
        const customerId = invoice.customer as string;
        const tenant = await db
          .select()
          .from(tenants)
          .where(eq(tenants.stripeCustomerId, customerId))
          .limit(1);

        if (tenant.length > 0 && tenant[0].status === "suspended") {
          await db
            .update(tenants)
            .set({ status: "active", updatedAt: new Date().toISOString() })
            .where(eq(tenants.id, tenant[0].id));
        }
        break;
      }
    }
  } catch (err) {
    try {
      await db.delete(stripeEvents).where(eq(stripeEvents.id, event.id));
    } catch (cleanupErr) {
      console.error(`[webhook] Failed to release event claim ${event.id}:`, cleanupErr);
    }
    console.error(`[webhook] Error processing ${event.type}:`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
