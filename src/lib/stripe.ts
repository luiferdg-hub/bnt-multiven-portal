export function stripeReady() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  return key.startsWith("sk_");
}

export async function createCheckout(input: {
  token: string;
  brand: string;
  orderNumber: string;
  amountCents: number;
  name: string;
  origin: string;
}) {
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", `${input.origin}/t/${input.token}?paid=1`);
  body.set("cancel_url", `${input.origin}/t/${input.token}`);
  body.set("client_reference_id", `${input.brand}:${input.orderNumber}`);
  body.set("metadata[brand]", input.brand);
  body.set("metadata[orderNumber]", input.orderNumber);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
  body.set("line_items[0][price_data][product_data][name]", input.name);
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!response.ok) return null;
  return (await response.json()) as { id: string; url: string | null };
}
