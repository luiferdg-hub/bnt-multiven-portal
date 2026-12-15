import { importMapped } from "@/lib/data";
import { isBrand } from "@/lib/brands";
import { parseCsv, type OrderField, ORDER_FIELDS } from "@/lib/domain";
import { currentAgent } from "@/lib/guard";

export async function POST(request: Request) {
  if (!(await currentAgent())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  if (!isBrand(String(body.brand || ""))) return Response.json({ error: "brand" }, { status: 400 });
  const table = parseCsv(String(body.csv || ""));
  const headers = table[0]?.map((cell) => cell.trim()) ?? [];
  const mapping = Array.isArray(body.mapping)
    ? body.mapping.map((field: string) => ((ORDER_FIELDS as readonly string[]).includes(field) ? field as OrderField : ""))
    : [];
  const result = await importMapped(body.brand, headers, table.slice(1), mapping);
  return Response.json(result);
}
