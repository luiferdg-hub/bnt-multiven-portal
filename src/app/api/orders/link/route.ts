import { isBrand } from "@/lib/brands";
import { orderLink } from "@/lib/data";
import { readImportKey } from "@/lib/import-auth";

export async function GET(request: Request) {
  if (!(await readImportKey(request))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const brand = url.searchParams.get("brand") || "";
  const orderNumber = url.searchParams.get("orderNumber") || url.searchParams.get("order") || "";
  if (!isBrand(brand) || !orderNumber) return Response.json({ error: "brand and orderNumber are required" }, { status: 400 });
  const link = await orderLink(brand, orderNumber, url.origin);
  if (!link) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(link);
}
