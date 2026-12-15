import { importJsonOrders, importMapped } from "@/lib/data";
import { autoMap, isBrandAllowed, parseCsv, readImportKey } from "@/lib/import-auth";
import { isBrand } from "@/lib/brands";

export async function POST(request: Request) {
  if (!(await readImportKey(request))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const text = await request.text();
  if (text.length > 2_000_000) return Response.json({ error: "Body is too large" }, { status: 413 });
  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("csv") || (!text.trim().startsWith("{") && !text.trim().startsWith("["))) {
      const brand = url.searchParams.get("brand") || "";
      if (!isBrand(brand)) return Response.json({ error: "Pass brand=bnt or brand=multiven" }, { status: 400 });
      const table = parseCsv(text);
      const headers = table[0]?.map((cell) => cell.trim()) ?? [];
      const result = await importMapped(brand, headers, table.slice(1), autoMap(headers));
      return Response.json({ ok: true, ...result });
    }
    const body = JSON.parse(text) as { brand?: string; orders?: unknown };
    const brand = body.brand || url.searchParams.get("brand") || "";
    if (!isBrand(brand) || !isBrandAllowed(brand)) return Response.json({ error: "brand must be bnt or multiven" }, { status: 400 });
    const result = await importJsonOrders(brand, body.orders ?? body);
    return Response.json({ ok: true, ...result });
  } catch {
    return Response.json({ error: "Could not read that import" }, { status: 400 });
  }
}
