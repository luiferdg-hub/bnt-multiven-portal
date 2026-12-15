import { Suspense } from "react";
import { io } from "next/cache";
import { exchangeAction } from "@/app/admin/actions";
import { listExchanges } from "@/lib/data";
import { requireAgent } from "@/lib/guard";

export const instant = false;

export default function Page() {
  return <Suspense fallback={<p>…</p>}><List /></Suspense>;
}

async function List() {
  await io();
  await requireAgent();
  const rows = await listExchanges();
  return (
    <main className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold">Cambios</h1>
      {rows.map((row) => (
        <form key={row.id} action={exchangeAction} className="rounded-3xl bg-white p-4">
          <input type="hidden" name="id" value={row.id} />
          <p className="font-bold">{row.brand.toUpperCase()} · {row.order_number}</p>
          <p>{row.item_name}: {row.old_size || "—"} → {row.new_size}</p>
          <p className="text-sm">{row.customer_name}</p>
          <label className="field mt-2">Estado
            <select name="status" defaultValue={row.status}>
              <option value="new">Nuevo</option>
              <option value="return_sent">Devolución enviada</option>
              <option value="closed">Cerrado</option>
            </select>
          </label>
          <label className="field mt-2">Nota<textarea name="notes" defaultValue={row.notes || ""} /></label>
          <button className="btn mt-3">Guardar</button>
        </form>
      ))}
    </main>
  );
}
