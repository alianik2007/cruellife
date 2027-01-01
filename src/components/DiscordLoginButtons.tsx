"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";
import type { Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import { DiscordIcon } from "./Navbar";

export function DiscordLoginButtons({
  lang,
  nextPath,
  discordConfigured,
  demoLoginEnabled,
  showDemoNote = true,
}: {
  lang: Locale;
  nextPath: string;
  discordConfigured: boolean;
  demoLoginEnabled: boolean;
  showDemoNote?: boolean;
}) {
  const t = getDict(lang);
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  async function loginDemo(mode: "player" | "staff") {
    setLoading(mode);
    try {
      await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {discordConfigured && (
          <a
            href={`/api/auth/discord?next=${encodeURIComponent(nextPath)}`}
            className="btn-discord"
          >
            <DiscordIcon className="h-4 w-4" />
            {t.nav.loginDiscord}
          </a>
        )}

        {demoLoginEnabled && (
          <>
            <button
              onClick={() => loginDemo("player")}
              disabled={loading !== null}
              className="btn-secondary"
            >
              <Users className="h-4 w-4 text-sky-400" />
              {loading === "player" ? "..." : t.nav.demoPlayer}
            </button>
            <button
              onClick={() => loginDemo("staff")}
              disabled={loading !== null}
              className="btn-discord"
            >
              <ShieldCheck className="h-4 w-4" />
              {loading === "staff" ? "..." : t.nav.demoStaff}
            </button>
          </>
        )}
      </div>

      {showDemoNote && !discordConfigured && demoLoginEnabled && (
        <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200/90">
          {t.join.demoNote}
        </p>
      )}
    </div>
  );
}
