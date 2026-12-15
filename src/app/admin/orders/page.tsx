import { Suspense } from "react";
import { io } from "next/cache";
import { listOrders } from "@/lib/data";
import { requireAgent } from "@/lib/guard";
import { headers } from "next/headers";

export const instant = false;

export default function Page() {
  return <Suspense fallback={<p>…</p>}><Orders /></Suspense>;
}

async function Orders() {
  await io();
  await requireAgent();
  const host = (await headers()).get("x-forwarded-host") || (await headers()).get("host") || "";
  const proto = (await headers()).get("x-forwarded-proto") || "http";
  const origin = host ? `${proto}://${host}` : "";
  const rows = await listOrders({});
  return (
    <main>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Pedidos</h1>
        <a className="font-bold underline" href="/api/admin/export">CSV</a>
      </div>
      <div className="mt-4 overflow-x-auto rounded-3xl bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead><tr><th className="p-3">Marca</th><th>Pedido</th><th>Estado</th><th>Enlace</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="p-3">{row.brand}{row.demo ? " · DEMO" : ""}</td>
                <td>{row.order_number}</td>
                <td>{row.status_raw || row.status}{row.delay_reason ? " · demora" : ""}{row.card_paid ? " · tarjeta" : ""}</td>
                <td><a className="underline" href={`/t/${row.token}`}>{origin}/t/{row.token.slice(0, 6)}…</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
