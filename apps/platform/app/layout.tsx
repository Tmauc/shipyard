import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shipyard — Multi-tenant SaaS Template",
  description:
    "Launch isolated SaaS tenants from a single codebase. Auto-provisioning, Stripe billing, per-tenant databases. Production-ready.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} className="dark">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400;500;700;900&f[]=cabinet-grotesk@700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-surface-0 text-text-primary noise">
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
