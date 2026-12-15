"use client";

import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const next: Lang = lang === "es" ? "en" : "es";
  return (
    <button
      type="button"
      className="rounded-full border-2 border-current px-3 py-2 text-sm font-bold"
      onClick={() => {
        document.cookie = `lang=${next};path=/;max-age=31536000;samesite=lax`;
        router.refresh();
      }}
    >
      {t(lang).language}
    </button>
  );
}
