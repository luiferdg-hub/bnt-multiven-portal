"use client";

import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/admin/actions";

const links = [
  ["/admin", "Colas"],
  ["/admin/exchanges", "Cambios"],
  ["/admin/cards", "Pagos"],
  ["/admin/delays", "Demoras"],
  ["/admin/orders", "Pedidos"],
  ["/admin/orders/import", "Importar"],
  ["/admin/settings", "Ajustes"],
  ["/admin/agents", "Agentes"],
];

export function AdminNav() {
  const path = usePathname();
  if (path === "/admin/login") return null;
  return (
    <header className="border-b border-[#d5deea] bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3">
        <div className="flex items-center justify-between">
          <a href="/admin" className="text-xl font-bold">Pedidos</a>
          <form action={signOutAction}><button className="text-sm font-bold underline">Salir</button></form>
        </div>
        <nav className="flex flex-wrap gap-2 text-sm font-bold">
          {links.map(([href, label]) => (
            <a key={href} href={href} className={`rounded-full px-3 py-2 ${path === href ? "bg-[#1f4e79] text-white" : "bg-[#e7eef6]"}`}>{label}</a>
          ))}
        </nav>
      </div>
    </header>
  );
}
