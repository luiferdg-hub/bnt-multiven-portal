import { Suspense } from "react";
import { io } from "next/cache";
import { resolveAction } from "@/app/admin/actions";
import { listCardAlerts } from "@/lib/data";
import { requireAgent } from "@/lib/guard";

export const instant = false;

export default function Page() {
  return <Suspense fallback={<p>…</p>}><Cards /></Suspense>;
}

async function Cards() {
  await io();
  await requireAgent();
  const rows = await listCardAlerts();
  return (
    <main className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold">Pagado con tarjeta</h1>
      {rows.length === 0 ? <p>No hay pagos con tarjeta.</p> : null}
      {rows.map((row) => (
        <article key={row.id} className="rounded-3xl bg-white p-4">
          <p className="font-bold">{row.brand.toUpperCase()} · {row.order_number} · {row.customer_name}</p>
          <p>{row.amount} · {row.status_snapshot} · {row.tracking_snapshot || "sin rastreo"}</p>
          {row.stripe_url ? <a className="underline" href={row.stripe_url}>Stripe</a> : null}
          {row.resolved ? <p className="mt-2 font-bold">Resuelto: {row.resolution}. {row.resolution_note}</p> : (
            <form action={resolveAction} className="mt-3 flex flex-col gap-2">
              <input type="hidden" name="id" value={row.id} />
              <select name="resolution" className="min-h-12 rounded-xl border-2 px-3 font-bold">
                <option value="relabeled">Relabeled</option>
                <option value="intercepted">Intercepted</option>
                <option value="refunded">Refunded</option>
                <option value="other">Other</option>
              </select>
              <textarea name="note" className="min-h-20 rounded-xl border-2 p-3" placeholder="Nota" />
              <button className="btn">Resolved</button>
            </form>
          )}
        </article>
      ))}
    </main>
  );
}
