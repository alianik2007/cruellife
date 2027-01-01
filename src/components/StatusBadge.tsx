import type { Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ApplicationStatus } from "@/lib/db";

const STYLE_MAP: Record<ApplicationStatus, string> = {
  pending: "border-amber-500/30 bg-amber-500/15 text-amber-200",
  approved: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200",
  rejected: "border-rose-500/30 bg-rose-500/15 text-rose-200",
  needs_info: "border-sky-500/30 bg-sky-500/15 text-sky-200",
};

export function StatusBadge({
  status,
  lang,
}: {
  status: ApplicationStatus;
  lang: Locale;
}) {
  const t = getDict(lang);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        STYLE_MAP[status] || STYLE_MAP.pending
      )}
    >
      {t.status[status]}
    </span>
  );
}
