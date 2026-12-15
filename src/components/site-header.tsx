"use client";

import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export function SiteHeader({ lang, onLang }: { lang: Lang; onLang: (lang: Lang) => void }) {
  const copy = t(lang);
  return (
    <header className="mx-auto flex w-full max-w-lg items-center justify-between px-5 pt-6">
      <a href="/" className="display text-2xl tracking-tight text-ink">
        MisslimBra
      </a>
      <button
        type="button"
        className="rounded-full border border-line bg-paper px-3 py-2 text-sm font-semibold"
        onClick={() => {
          const next = lang === "en" ? "es" : "en";
          setLangCookie(next);
          onLang(next);
        }}
      >
        {copy.language}
      </button>
    </header>
  );
}

export function RefreshHeader({ lang }: { lang: Lang }) {
  const router = useRouter();
  return <SiteHeader lang={lang} onLang={() => router.refresh()} />;
}

export function setLangCookie(lang: Lang) {
  document.cookie = `mb_lang=${lang};path=/;max-age=31536000;samesite=lax`;
  document.documentElement.lang = lang;
}
