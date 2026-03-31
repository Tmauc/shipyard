import { useTranslations } from "next-intl";

const steps = ["step1", "step2", "step3"] as const;

export function HowItWorks() {
  const t = useTranslations("howItWorks");

  return (
    <section className="relative py-32 px-6">
      {/* Divider line */}
      <div className="glow-line mx-auto max-w-xs mb-32" />

      <div className="mx-auto max-w-5xl">
        <div className="text-center mb-20">
          <p className="text-xs font-medium text-accent uppercase tracking-[0.2em] mb-3">
            {t("eyebrow")}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            {t("title")}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-8">
          {steps.map((step, i) => (
            <div key={step} className="relative text-center group">
              {/* Connector line */}
              {i < 2 && (
                <div className="hidden md:block absolute top-8 left-[60%] w-[80%] border-t border-dashed border-border" />
              )}

              {/* Number */}
              <div className="relative z-10 mx-auto w-16 h-16 rounded-2xl border border-border bg-surface-1 flex items-center justify-center mb-6 group-hover:border-accent/40 group-hover:bg-accent/5 transition-all duration-300">
                <span className="font-display text-2xl font-bold text-text-dim group-hover:text-accent transition-colors">
                  {i + 1}
                </span>
              </div>

              <h3 className="text-lg font-semibold text-text-primary mb-3">
                {t(`${step}.title`)}
              </h3>
              <p className="text-sm text-text-muted leading-relaxed max-w-xs mx-auto">
                {t(`${step}.description`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
