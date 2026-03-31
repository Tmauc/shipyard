import { useTranslations } from "next-intl";

export function Hero() {
  const t = useTranslations("hero");

  return (
    <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden">
      {/* Grid background with radial fade */}
      <div className="absolute inset-0 grid-bg-fade" />

      {/* Glow orbs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full bg-accent/8 blur-[120px] animate-pulse-slow" />
      <div className="absolute bottom-1/4 left-1/3 w-[300px] h-[300px] rounded-full bg-blue-600/5 blur-[100px]" />

      <div className="relative z-10 mx-auto max-w-4xl px-6 text-center pt-32 pb-20">
        {/* Badge */}
        <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-border bg-surface-2/60 backdrop-blur-sm px-4 py-1.5 mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
          <span className="text-xs font-medium text-text-secondary tracking-wide uppercase">
            {t("badge")}
          </span>
        </div>

        {/* Title */}
        <h1 className="animate-fade-up delay-100 font-display text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.05]">
          <span className="text-text-primary">{t("title")}</span>
          <br />
          <span className="bg-gradient-to-r from-accent via-blue-400 to-cyan-400 bg-clip-text text-transparent">
            {t("titleHighlight")}
          </span>
        </h1>

        {/* Description */}
        <p className="animate-fade-up delay-200 mt-6 text-lg sm:text-xl text-text-secondary max-w-2xl mx-auto leading-relaxed">
          {t("description")}
        </p>

        {/* CTAs */}
        <div className="animate-fade-up delay-300 mt-10 flex flex-wrap items-center justify-center gap-4">
          <a
            href="#pricing"
            className="group relative inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-white font-medium px-7 py-3 rounded-lg transition-all duration-200 glow-blue"
          >
            {t("cta")}
            <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </a>
          <a
            href="https://github.com"
            className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary border border-border hover:border-zinc-600 px-7 py-3 rounded-lg transition-all duration-200"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
            </svg>
            {t("ctaSecondary")}
          </a>
        </div>

        {/* Terminal preview */}
        <div className="animate-fade-up delay-500 mt-16 mx-auto max-w-xl">
          <div className="rounded-xl border border-border bg-surface-1/80 backdrop-blur-sm overflow-hidden shadow-2xl">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border-subtle">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              </div>
              <span className="text-[11px] text-text-dim font-mono ml-2">terminal</span>
            </div>
            <div className="p-5 font-mono text-sm leading-7 text-left">
              <p><span className="text-text-dim">$</span> <span className="text-text-secondary">stripe webhook received</span></p>
              <p><span className="text-emerald-500">✓</span> <span className="text-text-muted">Database created</span> <span className="text-text-dim">— 1.2s</span></p>
              <p><span className="text-emerald-500">✓</span> <span className="text-text-muted">Schema pushed</span> <span className="text-text-dim">— 0.8s</span></p>
              <p><span className="text-emerald-500">✓</span> <span className="text-text-muted">Admin user seeded</span> <span className="text-text-dim">— 0.3s</span></p>
              <p><span className="text-emerald-500">✓</span> <span className="text-text-muted">Vercel project deployed</span> <span className="text-text-dim">— 38.4s</span></p>
              <p><span className="text-emerald-500">✓</span> <span className="text-text-muted">Welcome email sent</span> <span className="text-text-dim">— 0.5s</span></p>
              <p className="mt-2"><span className="text-accent">→</span> <span className="text-text-primary">acme-corp.yourapp.com is live</span></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
