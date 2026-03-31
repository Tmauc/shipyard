"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

export function FAQ() {
  const t = useTranslations("faq");
  const items = t.raw("items") as Array<{ q: string; a: string }>;
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="relative py-32 px-6">
      <div className="mx-auto max-w-2xl">
        <div className="text-center mb-16">
          <p className="text-xs font-medium text-accent uppercase tracking-[0.2em] mb-3">
            {t("eyebrow")}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            {t("title")}
          </h2>
        </div>

        <div className="space-y-px rounded-xl border border-border overflow-hidden">
          {items.map((item, i) => {
            const isOpen = openIndex === i;
            return (
              <div key={i} className="bg-surface-1/30">
                <button
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="w-full flex items-center justify-between px-6 py-5 text-left hover:bg-surface-1/60 transition-colors"
                >
                  <span className="text-sm font-medium text-text-primary pr-4">
                    {item.q}
                  </span>
                  <svg
                    className={`w-4 h-4 shrink-0 text-text-dim transition-transform duration-200 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 animate-fade-in">
                    <p className="text-sm text-text-muted leading-relaxed">
                      {item.a}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
