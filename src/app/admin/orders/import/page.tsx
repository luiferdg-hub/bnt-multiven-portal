import { Suspense } from "react";
import { io } from "next/cache";
import { ImportCsv } from "@/components/import-csv";
import { requireAgent } from "@/lib/guard";

export const instant = false;

export default function Page() {
  return <Suspense fallback={<p>…</p>}><ImportPage /></Suspense>;
}

async function ImportPage() {
  await io();
  await requireAgent();
  return (
    <main className="max-w-2xl">
      <h1 className="text-3xl font-bold">Importar</h1>
      <p className="mt-2">Elige BNT o Multiven. Las columnas del reporte de Picallex (Id Orden, Status, Fecha de Envio, Tracking #, Shiped Via, Payment) se sugieren solas. Varias filas con el mismo Id Orden se juntan como artículos.</p>
      <div className="mt-4 rounded-3xl bg-white p-4"><ImportCsv /></div>
    </main>
  );
}
