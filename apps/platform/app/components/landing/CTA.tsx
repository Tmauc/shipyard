import { useTranslations } from "next-intl";

export function CTA() {
  const t = useTranslations("cta");

  return (
    <section className="relative py-32 px-6">
      <div className="glow-line mx-auto max-w-xs mb-32" />

      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-4">
          {t("title")}
        </h2>
        <p className="text-lg text-text-secondary mb-10">
          {t("description")}
        </p>
        <a
          href="#pricing"
          className="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-white font-medium px-8 py-3.5 rounded-lg transition-all duration-200 glow-blue"
        >
          {t("button")}
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </a>
      </div>
    </section>
  );
}
