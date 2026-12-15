import { getOrderByPass, getOrderByToken, saveStripeSession } from "@/lib/data";
import { isMoneyOrder, parseAmount } from "@/lib/domain";
import { createCheckout, stripeReady } from "@/lib/stripe";

export async function POST(request: Request) {
  if (!stripeReady()) return Response.json({ error: "Stripe is not configured" }, { status: 404 });
  const form = await request.formData().catch(() => null);
  const token = String(form?.get("token") || "");
  const pass = String(form?.get("pass") || "");
  const order = pass ? await getOrderByPass(pass) : token ? await getOrderByToken(token) : null;
  if (!order || order.card_paid || !isMoneyOrder(order.payment)) {
    return Response.json({ error: "This order cannot be paid by card" }, { status: 400 });
  }
  const cents = parseAmount(order.amount);
  if (!cents) return Response.json({ error: "This order has no amount" }, { status: 400 });
  const origin = new URL(request.url).origin;
  const session = await createCheckout({
    token: order.token,
    brand: order.brand,
    orderNumber: order.order_number,
    amountCents: cents,
    name: `${order.brand.toUpperCase()} ${order.order_number}`,
    origin,
  });
  if (!session?.url) return Response.json({ error: "Stripe did not start checkout" }, { status: 502 });
  await saveStripeSession(order.id, session.id, session.url);
  return Response.redirect(session.url, 303);
}
