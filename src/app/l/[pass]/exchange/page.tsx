import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { BrandLogo } from "@/components/logos";
import { LangToggle } from "@/components/lang-toggle";
import { isBrand } from "@/lib/brands";
import { currentLang } from "@/lib/cookies";
import { createExchange, getBrandSettings, getOrderByPass, itemsFor } from "@/lib/data";
import { t } from "@/lib/i18n";

export const instant = false;

export default function Page({ params }: { params: Promise<{ pass: string }> }) {
  return (
    <Suspense fallback={<p className="p-8">…</p>}>
      <Exchange params={params} />
    </Suspense>
  );
}

async function Exchange({ params }: { params: Promise<{ pass: string }> }) {
  await io();
  const { pass } = await params;
  const order = await getOrderByPass(pass);
  if (!order || !isBrand(order.brand) || order.status !== "entregada") notFound();
  const [items, settings, lang] = await Promise.all([itemsFor(order.id), getBrandSettings(order.brand), currentLang()]);
  const copy = t(lang);
  const sizes = (settings?.sizes || "").split(",").map((size) => size.trim()).filter(Boolean);
  async function submit(formData: FormData) {
    "use server";
    const current = await getOrderByPass(pass);
    if (!current) notFound();
    const result = await createExchange({
      token: current.token,
      itemId: String(formData.get("item") || ""),
      newSize: String(formData.get("size") || ""),
    });
    if ("id" in result) redirect(`/l/${pass}/exchange?ok=1`);
  }
  return (
    <div data-brand={order.brand}>
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-6">
        <div className="flex items-center justify-between">
          <a href={`/l/${pass}`}><BrandLogo brand={order.brand} className="h-10 w-auto" /></a>
          <LangToggle lang={lang} />
        </div>
        <h1 className="text-3xl font-bold">{copy.exchange}</h1>
        <form action={submit} className="card flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="font-bold">{copy.whichItem}</legend>
            {items.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-lg">
                <input type="radio" name="item" value={item.id} required />
                {item.name}{item.size ? ` · ${item.size}` : ""}
              </label>
            ))}
          </fieldset>
          <label className="field">
            {copy.newSize}
            <select name="size" required defaultValue="">
              <option value="" />
              {sizes.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button className="btn">{copy.sendExchange}</button>
        </form>
        <section className="card">
          <h2 className="font-bold">{copy.returnTo}</h2>
          <p className="mt-2 whitespace-pre-wrap">{settings?.return_address}</p>
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold">{copy.faq}</h2>
          <article className="card"><h3 className="font-bold">{copy.faqSizing}</h3><p className="mt-2 whitespace-pre-wrap">{settings?.faq_sizing}</p></article>
          <article className="card"><h3 className="font-bold">{copy.faqHow}</h3><p className="mt-2 whitespace-pre-wrap">{settings?.faq_how}</p></article>
          <article className="card"><h3 className="font-bold">{copy.faqTime}</h3><p className="mt-2 whitespace-pre-wrap">{settings?.faq_timeline}</p></article>
        </section>
        <a className="btn quiet" href={`tel:${settings?.phone_tel}`}>{copy.call} {settings?.phone_display}</a>
      </main>
    </div>
  );
}
