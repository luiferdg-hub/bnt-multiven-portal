import { Suspense } from "react";
import { io } from "next/cache";
import { addAgentAction, removeAgentAction } from "@/app/admin/actions";
import { InviteCodeButton } from "@/components/invite-code-button";
import { listAgents } from "@/lib/data";
import { requireOwner } from "@/lib/guard";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p>…</p>}>
      <Agents />
    </Suspense>
  );
}

async function Agents() {
  await io();
  await requireOwner();
  const agents = await listAgents();
  return (
    <main className="max-w-xl">
      <h1 className="text-3xl font-bold">Agentes</h1>
      <ul className="mt-4 flex flex-col gap-2">
        {agents.map((agent) => (
          <li key={agent.email} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
            <span>{agent.name} · {agent.email} · {agent.role}</span>
            <span className="flex shrink-0 items-start gap-3">
              {agent.role === "agent" ? <InviteCodeButton email={agent.email} /> : null}
              <form action={removeAgentAction}>
                <input type="hidden" name="email" value={agent.email} />
                <button className="underline">Quitar</button>
              </form>
            </span>
          </li>
        ))}
      </ul>
      <form action={addAgentAction} className="mt-4 flex flex-col gap-2 rounded-3xl bg-white p-4">
        <input className="min-h-12 rounded-xl border-2 px-3" type="email" name="email" required placeholder="Email" />
        <input className="min-h-12 rounded-xl border-2 px-3" name="name" placeholder="Nombre" />
        <button className="btn">Agregar</button>
      </form>
    </main>
  );
}
