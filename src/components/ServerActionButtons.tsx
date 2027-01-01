"use client";

import { useState } from "react";
import { Check, Copy, Play } from "lucide-react";
import type { Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import { safeHref } from "@/lib/utils";

export function ServerActionButtons({
  lang,
  connectUrl,
  connectCommand,
  compact = false,
}: {
  lang: Locale;
  connectUrl: string;
  connectCommand: string;
  compact?: boolean;
}) {
  const t = getDict(lang);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(connectCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className={compact ? "flex flex-col gap-2" : "flex flex-wrap items-center gap-3"}>
      <a href={safeHref(connectUrl)} className="btn-primary">
        <Play className="h-4 w-4 fill-current" />
        {t.home.ctaConnect}
      </a>
      <button type="button" onClick={handleCopy} className="btn-secondary">
        {copied ? (
          <>
            <Check className="h-4 w-4 text-emerald-400" />
            {t.home.copied}
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 text-zinc-400" />
            {t.home.copyConnect}
          </>
        )}
      </button>
    </div>
  );
}
