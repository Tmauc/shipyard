"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function Nav() {
  const t = useTranslations("nav");
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border-subtle bg-surface-0/80 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          <span className="font-display text-lg font-bold tracking-tight">
            Shipyard
          </span>
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="text-sm text-text-muted hover:text-text-primary transition-colors">
            {t("features")}
          </a>
          <a href="#pricing" className="text-sm text-text-muted hover:text-text-primary transition-colors">
            {t("pricing")}
          </a>
          <a href="#faq" className="text-sm text-text-muted hover:text-text-primary transition-colors">
            {t("docs")}
          </a>
        </div>

        {/* Desktop actions */}
        <div className="hidden md:flex items-center gap-3">
          <a
            href="/login"
            className="text-sm text-text-secondary hover:text-text-primary transition-colors px-3 py-1.5"
          >
            {t("login")}
          </a>
          <a
            href="#pricing"
            className="text-sm font-medium bg-zinc-50 text-zinc-950 px-4 py-2 rounded-lg hover:bg-white transition-colors"
          >
            {t("getStarted")}
          </a>
        </div>

        {/* Mobile toggle */}
        <button
          className="md:hidden p-2 text-text-muted"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {mobileOpen ? (
              <path d="M18 6L6 18M6 6l12 12" />
            ) : (
              <path d="M3 12h18M3 6h18M3 18h18" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border-subtle bg-surface-0/95 backdrop-blur-xl animate-slide-down">
          <div className="px-6 py-4 space-y-3">
            <a href="#features" className="block text-sm text-text-secondary hover:text-text-primary py-2">{t("features")}</a>
            <a href="#pricing" className="block text-sm text-text-secondary hover:text-text-primary py-2">{t("pricing")}</a>
            <a href="#faq" className="block text-sm text-text-secondary hover:text-text-primary py-2">{t("docs")}</a>
            <div className="pt-3 border-t border-border-subtle flex gap-3">
              <a href="/login" className="text-sm text-text-secondary py-2">{t("login")}</a>
              <a href="#pricing" className="text-sm font-medium bg-zinc-50 text-zinc-950 px-4 py-2 rounded-lg">{t("getStarted")}</a>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
