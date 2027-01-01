import { notFound } from "next/navigation";
import type { Locale } from "@/config/site";
import { isValidLocale } from "@/lib/i18n";
import { RulesClient } from "@/components/RulesClient";

export default async function RulesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const locale: Locale = lang;

  return <RulesClient lang={locale} />;
}
