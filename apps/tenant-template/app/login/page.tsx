"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        setError(t("invalidCredentials"));
        return;
      }

      router.push("/dashboard");
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="bg-surface-1/30 border border-border/40 rounded-xl p-8">
          <h1 className="text-lg font-semibold mb-1">{t("login")}</h1>
          <p className="text-sm text-text-muted mb-6">Enter your credentials to continue.</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-text-muted uppercase tracking-wider">
                {t("email")}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-surface-0 border border-border rounded-lg px-3.5 py-2.5 text-sm placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-zinc-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-text-muted uppercase tracking-wider">
                {t("password")}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-surface-0 border border-border rounded-lg px-3.5 py-2.5 text-sm placeholder:text-text-dim focus:outline-none focus:ring-2 focus:ring-zinc-600"
              />
            </div>

            {error && (
              <div className="bg-red-950/30 border border-red-900/30 rounded-lg px-3.5 py-2.5 text-xs text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-zinc-50 text-zinc-950 font-medium py-2.5 rounded-lg hover:bg-white disabled:opacity-40 transition-colors text-sm"
            >
              {loading ? "..." : t("login")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
