import Stripe from "stripe";

// Sent on each request: the SDK types only accept its own latest version on the client.
const REQUEST_OPTIONS: Stripe.RequestOptions = { apiVersion: "2025-02-24.acacia" };

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is required");
    stripeInstance = new Stripe(key);
  }
  return stripeInstance;
}

const PLAN_PRICES: Record<string, string | undefined> = {
  starter: process.env.STRIPE_PRICE_STARTER,
  pro: process.env.STRIPE_PRICE_PRO,
  enterprise: process.env.STRIPE_PRICE_ENTERPRISE,
};

export async function createCheckoutSession(opts: {
  plan: string;
  email: string;
  slug: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<string> {
  const stripe = getStripe();
  const priceId = PLAN_PRICES[opts.plan];
  if (!priceId) throw new Error(`No price configured for plan: ${opts.plan}`);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: opts.email,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${opts.successUrl}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: opts.cancelUrl,
    metadata: {
      tenantSlug: opts.slug,
      plan: opts.plan,
      email: opts.email,
    },
  }, REQUEST_OPTIONS);

  if (!session.url) throw new Error("Stripe did not return a checkout URL");
  return session.url;
}

export async function createBillingPortalSession(
  customerId: string,
  returnUrl: string
): Promise<string> {
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  }, REQUEST_OPTIONS);
  return session.url;
}
