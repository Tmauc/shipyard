"use client";

import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";

interface BrandingConfig {
  primaryColor: string;
  fontFamily: string;
  logo: string | null;
  borderRadius: string;
  darkMode: string;
}

export default function SettingsPage() {
  const t = useTranslations("settings");
  const [config, setConfig] = useState<BrandingConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/config?key=branding")
      .then((r) => r.json())
      .then((data) => setConfig(data.value ? JSON.parse(data.value) : null));
  }, []);

  async function handleSave() {
    if (!config) return;
    setSaving(true);
    setSaved(false);

    await fetch("/api/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "branding", value: JSON.stringify(config) }),
    });

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  if (!config) {
    return (
      <div className="flex items-center justify-center py-20 text-text-dim text-sm">
        Loading...
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold mb-8">{t("title")}</h1>

      <div className="bg-surface-1/30 border border-border/40 rounded-xl p-6 space-y-6">
        <h2 className="text-sm font-semibold text-text-primary">{t("branding")}</h2>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-text-muted uppercase tracking-wider">
              {t("primaryColor")}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={config.primaryColor}
                onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
                className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-transparent"
              />
              <input
                type="text"
                value={config.primaryColor}
                onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
                className="flex-1 bg-surface-0 border border-border rounded-lg px-3.5 py-2.5 text-sm font-mono text-text-secondary focus:outline-none focus:ring-2 focus:ring-zinc-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-text-muted uppercase tracking-wider">
              {t("fontFamily")}
            </label>
            <select
              value={config.fontFamily}
              onChange={(e) => setConfig({ ...config, fontFamily: e.target.value })}
              className="w-full bg-surface-0 border border-border rounded-lg px-3.5 py-2.5 text-sm text-text-secondary focus:outline-none focus:ring-2 focus:ring-zinc-600 appearance-none"
            >
              <option value="Inter">Inter</option>
              <option value="Satoshi">Satoshi</option>
              <option value="DM Sans">DM Sans</option>
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="system-ui">System Default</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-text-muted uppercase tracking-wider">
              {t("logo")}
            </label>
            <input
              type="url"
              value={config.logo || ""}
              onChange={(e) => setConfig({ ...config, logo: e.target.value || null })}
              placeholder="https://..."
              className="w-full bg-surface-0 border border-border rounded-lg px-3.5 py-2.5 text-sm placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-zinc-600"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-zinc-50 text-zinc-950 font-medium px-5 py-2 rounded-lg hover:bg-white disabled:opacity-40 transition-colors text-sm"
          >
            {saving ? "Saving..." : t("save")}
          </button>
          {saved && (
            <span className="text-xs text-emerald-400 animate-fade-in">
              {t("saved")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
