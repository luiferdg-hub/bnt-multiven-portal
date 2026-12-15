"use client";

import { useState } from "react";
import { autoMap, parseCsv, ORDER_FIELDS, type OrderField } from "@/lib/domain";

export function ImportCsv() {
  const [brand, setBrand] = useState<"bnt" | "multiven">("bnt");
  const [text, setText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<(OrderField | "")[]>([]);
  const [result, setResult] = useState("");

  function onFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const csv = String(reader.result || "");
      const rows = parseCsv(csv);
      const head = rows[0]?.map((cell) => cell.trim()) ?? [];
      setText(csv);
      setHeaders(head);
      setMapping(autoMap(head));
    };
    reader.readAsText(file);
  }

  async function upload() {
    const response = await fetch("/api/admin/orders/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand, csv: text, mapping }),
    });
    const body = await response.json();
    setResult(response.ok ? `Creados ${body.created}, actualizados ${body.updated}` : body.error || "Error");
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="field">Marca
        <select value={brand} onChange={(event) => setBrand(event.target.value as "bnt" | "multiven")}>
          <option value="bnt">BNT</option>
          <option value="multiven">Multiven</option>
        </select>
      </label>
      <input type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; if (file) onFile(file); }} />
      {headers.map((header, index) => (
        <label key={`${header}-${index}`} className="grid grid-cols-2 items-center gap-2 text-sm font-bold">
          {header || `Col ${index + 1}`}
          <select value={mapping[index] || ""} onChange={(event) => {
            const next = [...mapping];
            next[index] = event.target.value as OrderField | "";
            setMapping(next);
          }}>
            <option value="">Ignorar</option>
            {ORDER_FIELDS.map((field) => <option key={field} value={field}>{field}</option>)}
          </select>
        </label>
      ))}
      {headers.length ? <button className="btn" type="button" onClick={upload}>Importar</button> : null}
      {result ? <p className="font-bold">{result}</p> : null}
    </div>
  );
}
