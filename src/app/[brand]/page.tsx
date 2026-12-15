import { notFound } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { BrandLogo } from "@/components/logos";
import { LangToggle } from "@/components/lang-toggle";
import { LookupForm } from "@/components/lookup-form";
import { isBrand } from "@/lib/brands";
import { currentLang } from "@/lib/cookies";
import { getBrandSettings } from "@/lib/data";
import { t } from "@/lib/i18n";

export const instant = false;

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ brand: string }>;
  searchParams: Promise<{ lista?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">…</p>}>
      <BrandHome params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BrandHome({
  params,
  searchParams,
}: {
  params: Promise<{ brand: string }>;
  searchParams: Promise<{ lista?: string }>;
}) {
  await io();
  const { brand } = await params;
  const lista = (await searchParams).lista === "1";
  if (!isBrand(brand)) notFound();
  const lang = await currentLang();
  const copy = t(lang);
  const settings = await getBrandSettings(brand);
  return (
    <div data-brand={brand}>
      <main className="mx-auto flex w-full max-w-lg flex-col gap-5 px-5 py-6">
        <div className="flex items-center justify-between">
          <a href="/" aria-label={copy.home}><BrandLogo brand={brand} className="h-10 w-auto" /></a>
          <LangToggle lang={lang} />
        </div>
        <LookupForm brand={brand} lang={lang} showList={lista} />
        <a className="btn" href={`tel:${settings?.phone_tel}`}>{copy.call} {settings?.phone_display}</a>
      </main>
    </div>
  );
}
