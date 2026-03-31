"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

const plans = ["starter", "pro", "enterprise"] as const;

export function Pricing() {
  const t = useTranslations("pricing");
  const [annual, setAnnual] = useState(false);

  return (
    <section id="pricing" className="relative py-32 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="text-center mb-16">
          <p className="text-xs font-medium text-accent uppercase tracking-[0.2em] mb-3">
            {t("eyebrow")}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-6">
            {t("title")}
          </h2>

          {/* Toggle */}
          <div className="inline-flex items-center gap-3 rounded-full border border-border bg-surface-1 p-1">
            <button
              onClick={() => setAnnual(false)}
              className={`text-xs font-medium px-4 py-1.5 rounded-full transition-all ${
                !annual
                  ? "bg-surface-3 text-text-primary"
                  : "text-text-muted hover:text-text-secondary"
              }`}
            >
              {t("monthly")}
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`text-xs font-medium px-4 py-1.5 rounded-full transition-all ${
                annual
                  ? "bg-surface-3 text-text-primary"
                  : "text-text-muted hover:text-text-secondary"
              }`}
            >
              {t("annual")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isPro = plan === "pro";
            return (
              <div
                key={plan}
                className={`relative rounded-2xl border p-8 transition-all duration-300 ${
                  isPro
                    ? "border-accent/40 bg-accent/[0.03] glow-blue scale-[1.02]"
                    : "border-border bg-surface-1/30 hover:border-zinc-700"
                }`}
              >
                {isPro && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="text-[10px] font-semibold uppercase tracking-widest bg-accent text-white px-3 py-1 rounded-full">
                      {t(`${plan}.badge`)}
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-text-primary mb-1">
                    {t(`${plan}.name`)}
                  </h3>
                  <p className="text-sm text-text-muted">
                    {t(`${plan}.description`)}
                  </p>
                </div>

                <div className="mb-8">
                  <span className="font-display text-4xl font-bold text-text-primary">
                    {t(`${plan}.price`)}
                  </span>
                  <span className="text-sm text-text-muted">
                    {t(`${plan}.period`)}
                  </span>
                </div>

                <ul className="space-y-3 mb-8">
                  {(
                    t.raw(`${plan}.features`) as string[]
                  ).map((feature: string, i: number) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-text-secondary">
                      <svg className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>

                <a
                  href="/api/checkout"
                  className={`block text-center text-sm font-medium py-2.5 rounded-lg transition-all duration-200 ${
                    isPro
                      ? "bg-accent hover:bg-accent-hover text-white"
                      : "bg-surface-2 hover:bg-surface-3 text-text-primary border border-border"
                  }`}
                >
                  {t(`${plan}.cta`)}
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
