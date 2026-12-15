import { BrandLogo } from "@/components/logos";
import { LangToggle } from "@/components/lang-toggle";
import { BRANDS } from "@/lib/brands";
import { currentLang } from "@/lib/cookies";
import { t } from "@/lib/i18n";
import { Suspense } from "react";
import { io } from "next/cache";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8 text-center">…</p>}>
      <Landing />
    </Suspense>
  );
}

async function Landing() {
  await io();
  const lang = await currentLang();
  const copy = t(lang);
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-5 px-5 py-8">
      <div className="flex items-center justify-end"><LangToggle lang={lang} /></div>
      <h1 className="text-4xl font-bold leading-tight">{copy.pick}</h1>
      <p className="text-lg text-[var(--color-muted)]">{copy.pickHint}</p>
      {(["bnt", "multiven"] as const).map((id) => (
        <a key={id} href={`/${id}`} data-brand={id} className="card flex items-center gap-3 border-2 border-[var(--color-ink)] text-[var(--color-ink)]">
          <BrandLogo brand={id} className="h-10 w-auto" />
          <span className="ml-auto text-sm font-bold">{BRANDS[id].phoneDisplay}</span>
        </a>
      ))}
    </main>
  );
}
