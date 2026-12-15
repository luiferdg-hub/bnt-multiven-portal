import { issueLookupPass, itemsFor, lookupOrders } from "@/lib/data";
import { isBrand } from "@/lib/brands";
import { formatDate, maskOrderNumber, timelineStep } from "@/lib/domain";
import { parseLang, t } from "@/lib/i18n";
import { allowLookup } from "@/lib/rate";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const brand = String(body?.brand || "");
  const phone = String(body?.phone || "");
  if (!(await allowLookup(request, `${brand}:${phone}`))) {
    return Response.json({ error: "slow" }, { status: 429 });
  }
  if (!isBrand(brand)) return Response.json({ error: "brand" }, { status: 400 });
  const result = await lookupOrders({
    brand,
    phone,
    zip: String(body?.zip || ""),
  });
  if ("needsZip" in result && result.needsZip) return Response.json({ needsZip: true });
  if ("error" in result) return Response.json({ error: result.error });
  if (!("orders" in result) || result.orders.length === 0) return Response.json({ error: "not_found" });
  const lang = parseLang(request.headers.get("cookie")?.match(/(?:^|;\s*)lang=(es|en)/)?.[1]);
  const copy = t(lang);
  const orders = await Promise.all(result.orders.map(async (order) => {
    const items = await itemsFor(order.id);
    const summary = items.length
      ? items.slice(0, 2).map((item) => (item.size ? `${item.name} · ${item.size}` : item.name)).join(", ") + (items.length > 2 ? ` +${items.length - 2}` : "")
      : "—";
    const step = timelineStep(order.status, order.tracking_number);
    const badge = order.delay_reason && !order.tracking_number
      ? copy.delay
      : step === "ingresada" ? copy.timeline[0]
        : step === "enviada" ? copy.timeline[1]
          : step === "en_camino" ? copy.timeline[2]
            : copy.timeline[3];
    const date = order.order_date || order.ship_date;
    return {
      pass: await issueLookupPass(order.id),
      orderNumber: maskOrderNumber(order.order_number),
      date: date ? formatDate(date, lang) : null,
      dateKind: order.order_date ? "ingreso" : order.ship_date ? "envio" : null,
      summary,
      badge,
    };
  }));
  return Response.json({ orders });
}
