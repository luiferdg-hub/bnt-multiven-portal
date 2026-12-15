import { Suspense } from "react";
import { io } from "next/cache";
import { delayAction } from "@/app/admin/actions";
import { BrandLogo } from "@/components/logos";
import { isBrand, type BrandId } from "@/lib/brands";
import { productChoices } from "@/lib/data";
import { requireAgent } from "@/lib/guard";

export const instant = false;

export default function Page({ searchParams }: { searchParams: Promise<{ brand?: string; updated?: string }> }) {
  return <Suspense fallback={<p>…</p>}><Delays searchParams={searchParams} /></Suspense>;
}

async function Delays({ searchParams }: { searchParams: Promise<{ brand?: string; updated?: string }> }) {
  await io();
  await requireAgent();
  const params = await searchParams;
  const brand: BrandId = isBrand(params.brand || "") ? params.brand as BrandId : "bnt";
  const products = await productChoices(brand);
  return (
    <main data-brand={brand} className="rounded-3xl p-2">
      <div className="mb-4 flex gap-3">
        <a href="/admin/delays?brand=bnt"><BrandLogo brand="bnt" className="h-8 w-auto" /></a>
        <a href="/admin/delays?brand=multiven"><BrandLogo brand="multiven" className="h-8 w-auto" /></a>
      </div>
      <h1 className="text-3xl font-bold">Demora por producto</h1>
      <p className="mt-2 max-w-xl">Elige un producto. La nueva fecha de envío se aplica a cada pedido sin rastreo que lo incluye. La entrega se calcula sola.</p>
      {params.updated ? <p className="mt-3 font-bold">Pedidos actualizados: {params.updated}</p> : null}
      <form action={delayAction} className="mt-4 flex max-w-xl flex-col gap-3 rounded-3xl bg-white p-5">
        <input type="hidden" name="brand" value={brand} />
        <label className="field">Producto
          <select name="product" required defaultValue={products[0]?.name || ""}>
            {products.map((product) => (
              <option key={`${product.name}-${product.sku}`} value={product.name}>{product.name} ({product.count})</option>
            ))}
          </select>
        </label>
        <label className="field">SKU (opcional)<input name="sku" placeholder={products[0]?.sku || ""} /></label>
        <label className="field">Motivo<textarea name="reason" required className="min-h-24" /></label>
        <label className="field">Nueva fecha de envío<input type="date" name="shipDate" required /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="field">Desde<input type="date" name="from" /></label>
          <label className="field">Hasta<input type="date" name="to" /></label>
        </div>
        <button className="btn">Aplicar a esos pedidos</button>
      </form>
    </main>
  );
}
