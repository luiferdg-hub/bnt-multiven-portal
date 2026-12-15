import { Suspense } from "react";
import { io } from "next/cache";
import { deleteDemoAction } from "@/app/admin/actions";
import { queueCounts } from "@/lib/data";
import { requireAgent } from "@/lib/guard";

export const instant = false;

export default function Page() {
  return <Suspense fallback={<p>…</p>}><Queues /></Suspense>;
}

async function Queues() {
  await io();
  const actor = await requireAgent();
  const counts = await queueCounts();
  const cards: [string, string, number][] = [
    ["/admin/exchanges", "Cambios de talla", counts.exchanges ?? 0],
    ["/admin/cards", "Pagado con tarjeta", counts.cards ?? 0],
    ["/admin/delays", "Demoras", counts.delays ?? 0],
  ];
  return (
    <main>
      <h1 className="text-3xl font-bold">Colas</h1>
      <p className="mt-1 text-sm">{actor.email} · {actor.agent.role}</p>
      <div className="mt-5 grid gap-3">
        {cards.map(([href, label, count]) => (
          <a key={href} href={href} className="rounded-3xl bg-white p-5">
            <p className="text-sm font-bold text-[#4d5b6e]">{label}</p>
            <p className="text-4xl font-bold">{count}</p>
          </a>
        ))}
      </div>
      {actor.agent.role === "owner" ? (
        <form action={deleteDemoAction} className="mt-6">
          <button className="rounded-full border-2 border-[#10233f] px-4 py-3 font-bold">Borrar pedidos demo</button>
        </form>
      ) : null}
    </main>
  );
}
