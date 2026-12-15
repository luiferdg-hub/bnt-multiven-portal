import { Suspense } from "react";
import { io } from "next/cache";
import { settingsAction } from "@/app/admin/actions";
import { isBrand, type BrandId } from "@/lib/brands";
import { getBrandSettings } from "@/lib/data";
import { requireOwner } from "@/lib/guard";

export const instant = false;

export default function Page({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  return <Suspense fallback={<p>…</p>}><Settings searchParams={searchParams} /></Suspense>;
}

async function Settings({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  await io();
  await requireOwner();
  const query = await searchParams;
  const brand: BrandId = isBrand(query.brand || "") ? query.brand as BrandId : "bnt";
  const settings = await getBrandSettings(brand);
  if (!settings) return null;
  return (
    <main className="max-w-2xl">
      <div className="mb-4 flex gap-2 font-bold">
        <a className="rounded-full bg-[#e7eef6] px-3 py-2" href="/admin/settings?brand=bnt">BNT</a>
        <a className="rounded-full bg-[#e5f2ef] px-3 py-2" href="/admin/settings?brand=multiven">Multiven</a>
      </div>
      <h1 className="text-3xl font-bold">Ajustes {brand.toUpperCase()}</h1>
      <form action={settingsAction} className="mt-4 flex flex-col gap-3 rounded-3xl bg-white p-4">
        <input type="hidden" name="brand" value={brand} />
        <label className="field">Teléfono visible<input name="phoneDisplay" defaultValue={settings.phone_display} /></label>
        <label className="field">Teléfono tel:<input name="phoneTel" defaultValue={settings.phone_tel} /></label>
        <label className="field">Dirección de devolución<textarea name="returnAddress" defaultValue={settings.return_address} /></label>
        <label className="field">Política<textarea name="policy" defaultValue={settings.policy} /></label>
        <label className="field">FAQ tallas<textarea name="faqSizing" defaultValue={settings.faq_sizing} /></label>
        <label className="field">FAQ cómo<textarea name="faqHow" defaultValue={settings.faq_how} /></label>
        <label className="field">FAQ plazos<textarea name="faqTimeline" defaultValue={settings.faq_timeline} /></label>
        <label className="field">Tallas<input name="sizes" defaultValue={settings.sizes} /></label>
        <button className="btn">Guardar</button>
      </form>
    </main>
  );
}
